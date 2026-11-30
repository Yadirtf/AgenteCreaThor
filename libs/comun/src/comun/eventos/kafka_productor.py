"""Adaptador Kafka del puerto Productor (confluent-kafka)."""

import logging

from confluent_kafka import KafkaError, Message, Producer

from comun.eventos.sobre import TOPIC_EVENTOS, Evento

log = logging.getLogger(__name__)


class ProductorKafka:
    """Publica con ``acks=all`` e idempotencia para no duplicar ni perder en reintentos."""

    def __init__(self, bootstrap: str, topic: str = TOPIC_EVENTOS) -> None:
        self._topic = topic
        self._productor = Producer(
            {
                "bootstrap.servers": bootstrap,
                "enable.idempotence": True,
                "acks": "all",
                "message.timeout.ms": 10_000,
            }
        )

    def publicar(self, evento: Evento) -> None:
        self._productor.produce(
            self._topic,
            key=evento.lead_id.encode("utf-8"),
            value=evento.a_bytes(),
            on_delivery=_al_entregar,
        )
        self._productor.poll(0)

    def cerrar(self, espera_s: float = 5.0) -> None:
        self._productor.flush(espera_s)


def _al_entregar(error: KafkaError | None, mensaje: Message) -> None:
    if error is not None:
        log.error("evento no entregado", extra={"datos": {"error": str(error)}})
        return
    log.info(
        "evento publicado",
        extra={"datos": {"particion": mensaje.partition(), "offset": mensaje.offset()}},
    )
