"""Productor y consumidor reales: clave por lead, commit manual, DLQ e idempotencia."""

import threading

import pytest
from confluent_kafka import Consumer
from confluent_kafka.admin import AdminClient, NewTopic

from comun.eventos import Evento, TipoEvento
from comun.eventos.consumidor import ConsumidorKafka
from comun.eventos.kafka_productor import ProductorKafka
from comun.eventos.sobre import TOPIC_DLQ, TOPIC_EVENTOS

pytestmark = pytest.mark.integracion


@pytest.fixture(scope="module", autouse=True)
def topics(kafka: str) -> None:
    admin = AdminClient({"bootstrap.servers": kafka})
    futuros = admin.create_topics(
        [NewTopic(TOPIC_EVENTOS, num_partitions=3), NewTopic(TOPIC_DLQ, num_partitions=1)]
    )
    for f in futuros.values():
        f.result(timeout=30)


def consumir_en_hilo(
    kafka: str, grupo: str, manejador: object, esperados: int
) -> tuple[list[Evento], ConsumidorKafka]:
    recibidos: list[Evento] = []
    consumidor = ConsumidorKafka(kafka, grupo)

    def manejar(evento: Evento) -> None:
        manejador(evento)  # type: ignore[operator]
        recibidos.append(evento)
        if len(recibidos) >= esperados:
            consumidor.detener()

    hilo = threading.Thread(target=consumidor.ejecutar, args=(manejar,), daemon=True)
    hilo.start()
    hilo.join(timeout=60)
    return recibidos, consumidor


def test_eventos_del_mismo_lead_llegan_en_orden(kafka: str) -> None:
    productor = ProductorKafka(kafka)
    for i in range(5):
        productor.publicar(Evento(tipo=TipoEvento.LEAD_CREADO, lead_id="L-ORDEN", datos={"i": i}))
    productor.cerrar()
    recibidos, _ = consumir_en_hilo(kafka, "grupo-orden", lambda e: None, 5)
    assert [e.datos["i"] for e in recibidos] == [0, 1, 2, 3, 4]


def test_fallo_persistente_va_a_la_dlq(kafka: str) -> None:
    productor = ProductorKafka(kafka)
    productor.publicar(Evento(tipo=TipoEvento.CITA_AGENDADA, lead_id="L-DLQ"))
    productor.cerrar()

    def siempre_falla(evento: Evento) -> None:
        raise RuntimeError("servicio externo caído")

    consumidor = ConsumidorKafka(kafka, "grupo-dlq")
    hilo = threading.Thread(target=consumidor.ejecutar, args=(siempre_falla,), daemon=True)
    hilo.start()

    lector = Consumer(
        {"bootstrap.servers": kafka, "group.id": "lector-dlq", "auto.offset.reset": "earliest"}
    )
    lector.subscribe([TOPIC_DLQ])
    encontrado = None
    for _ in range(90):  # la DLQ también recibe los eventos de otras pruebas: buscamos el nuestro
        mensaje = lector.poll(1.0)
        if mensaje is None or mensaje.error():
            continue
        if Evento.desde_bytes(mensaje.value()).lead_id == "L-DLQ":
            encontrado = mensaje
            break
    consumidor.detener()
    lector.close()
    assert encontrado is not None
    assert dict(encontrado.headers())["motivo"] == b"reintentos_agotados"
