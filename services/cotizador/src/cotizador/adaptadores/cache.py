"""Caché de la última copia conocida de cada servicio del catálogo (plan B)."""

import json
from dataclasses import asdict
from typing import Protocol

import redis

from cotizador.dominio import InfoServicio

_PREFIJO = "cotizador:catalogo:"


class CacheCatalogo(Protocol):
    def guardar(self, servicio: InfoServicio) -> None: ...

    def leer(self, servicio_id: str) -> InfoServicio | None: ...


class CacheEnMemoria:
    def __init__(self) -> None:
        self._datos: dict[str, InfoServicio] = {}

    def guardar(self, servicio: InfoServicio) -> None:
        self._datos[servicio.id] = servicio

    def leer(self, servicio_id: str) -> InfoServicio | None:
        return self._datos.get(servicio_id)


class CacheRedis:
    """Sin TTL a propósito: una copia vieja es mejor que no responder (se marca en la respuesta)."""

    def __init__(self, url: str) -> None:
        self._redis = redis.Redis.from_url(url, socket_timeout=1, decode_responses=True)

    def guardar(self, servicio: InfoServicio) -> None:
        self._redis.set(_PREFIJO + servicio.id, json.dumps(asdict(servicio)))

    def leer(self, servicio_id: str) -> InfoServicio | None:
        crudo = self._redis.get(_PREFIJO + servicio_id)
        return InfoServicio(**json.loads(str(crudo))) if crudo else None
