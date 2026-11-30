"""correlation_id: identifica una conversación a través de todos los servicios."""

import uuid
from contextvars import ContextVar

CABECERA = "x-correlation-id"
_actual: ContextVar[str] = ContextVar("correlation_id", default="-")


def nuevo() -> str:
    return uuid.uuid4().hex[:12]


def obtener() -> str:
    return _actual.get()


def establecer(valor: str | None) -> str:
    """Fija el correlation_id del contexto actual (o crea uno) y lo devuelve."""
    valor = valor or nuevo()
    _actual.set(valor)
    return valor
