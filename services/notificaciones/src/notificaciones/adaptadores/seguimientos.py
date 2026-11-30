"""Agenda de seguimientos: en memoria y en Redis (compartida entre instancias)."""

import json
import threading
from typing import Any

import redis

_ZSET = "notificaciones:seguimientos"
_DATOS = "notificaciones:seguimiento:"


class SeguimientosEnMemoria:
    def __init__(self) -> None:
        self._items: dict[str, tuple[float, dict[str, Any], int]] = {}
        self._candado = threading.Lock()

    def programar(self, lead_id: str, vence_en: float, datos: dict[str, Any], intento: int) -> None:
        with self._candado:
            self._items[lead_id] = (vence_en, datos, intento)

    def cancelar(self, lead_id: str) -> None:
        with self._candado:
            self._items.pop(lead_id, None)

    def vencidos(self, ahora: float) -> list[tuple[str, dict[str, Any], int]]:
        with self._candado:
            listos = [(k, v) for k, v in self._items.items() if v[0] <= ahora]
            for k, _ in listos:
                del self._items[k]
        return [(k, datos, intento) for k, (_, datos, intento) in listos]


class SeguimientosRedis:
    """Un ZSET ordenado por vencimiento. ``ZREM`` actúa como reclamo atómico: si dos
    instancias ven el mismo seguimiento vencido, solo una lo procesa."""

    def __init__(self, url: str) -> None:
        self._redis = redis.Redis.from_url(url, socket_timeout=2, decode_responses=True)

    def programar(self, lead_id: str, vence_en: float, datos: dict[str, Any], intento: int) -> None:
        tuberia = self._redis.pipeline()
        tuberia.set(_DATOS + lead_id, json.dumps({"datos": datos, "intento": intento}))
        tuberia.zadd(_ZSET, {lead_id: vence_en})
        tuberia.execute()

    def cancelar(self, lead_id: str) -> None:
        self._redis.zrem(_ZSET, lead_id)
        self._redis.delete(_DATOS + lead_id)

    def vencidos(self, ahora: float) -> list[tuple[str, dict[str, Any], int]]:
        resultado: list[tuple[str, dict[str, Any], int]] = []
        miembros = self._redis.zrangebyscore(_ZSET, 0, ahora)
        for lead_id in (str(m) for m in miembros):
            if not self._redis.zrem(_ZSET, lead_id):
                continue  # otra instancia lo reclamó
            crudo = self._redis.get(_DATOS + lead_id)
            if crudo:
                guardado = json.loads(str(crudo))
                resultado.append((lead_id, guardado["datos"], int(guardado["intento"])))
        return resultado
