"""Bucle de consumo con commit manual, reintentos y cola de mensajes muertos (DLQ).

Garantía: *al menos una vez*. El offset solo se confirma después de procesar
(o de enviar a la DLQ), así que un reinicio puede repetir mensajes: los
manejadores deben ser idempotentes.
"""

import logging
import signal
import threading
import time
from collections.abc import Callable

from confluent_kafka import Consumer, Message, Producer
from pydantic import ValidationError

from comun import correlacion
from comun.eventos.sobre import TOPIC_DLQ, TOPIC_EVENTOS, Evento

log = logging.getLogger(__name__)
Manejador = Callable[[Evento], None]
MAX_INTENTOS = 3


class ConsumidorKafka:
    def __init__(self, bootstrap: str, grupo: str, topic: str = TOPIC_EVENTOS) -> None:
        self._topic = topic
        self._activo = True
        self._consumidor = Consumer(
            {
                "bootstrap.servers": bootstrap,
                "group.id": grupo,
                "enable.auto.commit": False,
                "auto.offset.reset": "earliest",
            }
        )
        self._dlq = Producer({"bootstrap.servers": bootstrap})

    def ejecutar(self, manejador: Manejador) -> None:
        if threading.current_thread() is threading.main_thread():
            # docker stop envía SIGTERM: terminamos el mensaje en curso y cerramos limpio.
            signal.signal(signal.SIGTERM, lambda *_: self.detener())
        self._consumidor.subscribe(
            [self._topic],
            on_assign=lambda _c, p: log.info(
                "particiones asignadas",
                extra={"datos": {"particiones": [x.partition for x in p]}},
            ),
        )
        try:
            while self._activo:
                mensaje = self._consumidor.poll(1.0)
                if mensaje is None or mensaje.error():
                    continue
                self._procesar(mensaje, manejador)
                self._consumidor.commit(message=mensaje, asynchronous=False)
        finally:
            self._consumidor.close()
            self._dlq.flush(5)

    def _procesar(self, mensaje: Message, manejador: Manejador) -> None:
        crudo = mensaje.value() or b""
        try:
            evento = Evento.desde_bytes(crudo)
        except ValidationError:
            log.warning("evento con formato inválido → DLQ")
            self._enviar_a_dlq(crudo, "formato_invalido")
            return
        correlacion.establecer(evento.correlation_id)
        for intento in range(1, MAX_INTENTOS + 1):
            try:
                manejador(evento)
                return
            except Exception:
                log.exception(
                    "fallo procesando evento",
                    extra={"datos": {"intento": intento, "tipo": evento.tipo}},
                )
                time.sleep(0.2 * 2**intento)  # backoff exponencial entre reintentos
        self._enviar_a_dlq(crudo, "reintentos_agotados")

    def _enviar_a_dlq(self, crudo: bytes, motivo: str) -> None:
        self._dlq.produce(TOPIC_DLQ, value=crudo, headers={"motivo": motivo})
        self._dlq.poll(0)

    def detener(self) -> None:
        self._activo = False
