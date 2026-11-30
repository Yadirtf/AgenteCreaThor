"""Registro de eventos ya procesados (consumidor idempotente)."""

import redis

TTL_S = 7 * 24 * 3600
_PREFIJO = "notificaciones:procesado:"


class RegistroEnMemoria:
    def __init__(self) -> None:
        self._ids: set[str] = set()

    def ya_procesado(self, evento_id: str) -> bool:
        return evento_id in self._ids

    def marcar(self, evento_id: str) -> None:
        self._ids.add(evento_id)


class RegistroRedis:
    """Compartido entre instancias: tras un rebalanceo, la otra instancia ve lo ya enviado."""

    def __init__(self, url: str) -> None:
        self._redis = redis.Redis.from_url(url, socket_timeout=2)

    def ya_procesado(self, evento_id: str) -> bool:
        return bool(self._redis.exists(_PREFIJO + evento_id))

    def marcar(self, evento_id: str) -> None:
        self._redis.set(_PREFIJO + evento_id, 1, ex=TTL_S)
