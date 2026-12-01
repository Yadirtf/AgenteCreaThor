"""Panel de estado: salud de cada servicio y retraso (lag) de los consumidores Kafka."""

import logging
import socket
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import httpx

from comun.eventos.sobre import TOPIC_EVENTOS
from comun.sondas import grpc_sano, http_sano

log = logging.getLogger(__name__)
GRUPOS = ("grupo-notificaciones", "grupo-crm")


class EstadoSistema:
    def __init__(
        self,
        sondas: dict[str, tuple[str, str]],
        kafka_bootstrap: str,
        extras: dict[str, str] | None = None,
    ) -> None:
        """``sondas``: nombre → (tipo "grpc" | "http" | "tcp" | "redis", destino).

        ``extras``: datos fijos para el panel (p. ej. modo del chat) más el campo especial
        ``avisos_url``: /health de notificaciones, que informa si Telegram está listo.
        """
        self._sondas = sondas
        self._kafka = kafka_bootstrap
        self._extras = dict(extras or {})
        self._avisos_url = self._extras.pop("avisos_url", "")
        self._hilos = ThreadPoolExecutor(max_workers=8)

    def consultar(self) -> dict[str, Any]:
        futuros = {
            nombre: self._hilos.submit(SONDAS[tipo], destino, 1.0)
            for nombre, (tipo, destino) in self._sondas.items()
        }
        servicios = [{"nombre": n, "sano": f.result()} for n, f in futuros.items()]
        return {
            "servicios": servicios,
            "kafka": self._lag(),
            "avisos": self._avisos(),
            **self._extras,
        }

    def _avisos(self) -> dict[str, Any]:
        if not self._avisos_url.startswith("http"):
            return {}
        try:
            with httpx.Client(timeout=1.0) as cliente:
                datos: dict[str, Any] = cliente.get(self._avisos_url).json()
                return datos
        except (httpx.HTTPError, ValueError):
            return {}

    def _lag(self) -> dict[str, Any]:
        if not self._kafka:
            return {"disponible": False}
        try:
            return {"disponible": True, "grupos": [self._lag_grupo(g) for g in GRUPOS]}
        except Exception:
            log.warning("no se pudo consultar Kafka")
            return {"disponible": False}

    def _lag_grupo(self, grupo: str) -> dict[str, Any]:
        from confluent_kafka import Consumer, TopicPartition

        consumidor = Consumer(
            {"bootstrap.servers": self._kafka, "group.id": grupo, "enable.auto.commit": False}
        )
        try:
            meta = consumidor.list_topics(TOPIC_EVENTOS, timeout=2)
            particiones = [
                TopicPartition(TOPIC_EVENTOS, p) for p in meta.topics[TOPIC_EVENTOS].partitions
            ]
            confirmados = consumidor.committed(particiones, timeout=2)
            detalle = []
            for tp in confirmados:
                _, alto = consumidor.get_watermark_offsets(tp, timeout=2)
                actual = max(tp.offset, 0)
                detalle.append({"particion": tp.partition, "lag": max(alto - actual, 0)})
        finally:
            consumidor.close()
        return {"grupo": grupo, "lag_total": sum(d["lag"] for d in detalle), "particiones": detalle}


def _conectar(destino: str, timeout: float) -> socket.socket:
    host, _, puerto = destino.rpartition(":")
    return socket.create_connection((host, int(puerto)), timeout=timeout)


def tcp_sano(destino: str, timeout: float = 1.0) -> bool:
    """El puerto acepta conexiones (p. ej. PostgreSQL)."""
    try:
        with _conectar(destino, timeout):
            return True
    except (OSError, ValueError):
        return False


def redis_sano(destino: str, timeout: float = 1.0) -> bool:
    """Redis responde PONG al comando PING (protocolo RESP, sin dependencias)."""
    try:
        with _conectar(destino, timeout) as conexion:
            conexion.sendall(b"PING\r\n")
            return conexion.recv(16).startswith(b"+PONG")
    except (OSError, ValueError):
        return False


SONDAS: dict[str, Callable[[str, float], bool]] = {
    "grpc": grpc_sano,
    "http": http_sano,
    "tcp": tcp_sano,
    "redis": redis_sano,
}
