"""Sobre (envelope) versionado de los eventos de dominio."""

import uuid
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from comun import correlacion

TOPIC_EVENTOS = "ventas.eventos"
TOPIC_DLQ = "ventas.eventos.dlq"


class TipoEvento(StrEnum):
    LEAD_CREADO = "lead.creado"
    LEAD_CALIFICADO = "lead.calificado"
    COTIZACION_GENERADA = "cotizacion.generada"
    CITA_AGENDADA = "cita.agendada"
    CITA_CANCELADA = "cita.cancelada"
    NOTIFICACION_ENVIADA = "notificacion.enviada"


class Evento(BaseModel):
    """Hecho ocurrido. La clave de partición es ``lead_id`` (orden por cliente)."""

    model_config = ConfigDict(frozen=True)

    tipo: TipoEvento
    lead_id: str
    datos: dict[str, Any] = Field(default_factory=dict)
    version: int = 1
    evento_id: str = Field(default_factory=lambda: uuid.uuid4().hex)
    ocurrido_en: datetime = Field(default_factory=lambda: datetime.now(UTC))
    correlation_id: str = Field(default_factory=correlacion.obtener)

    def a_bytes(self) -> bytes:
        return self.model_dump_json().encode("utf-8")

    @classmethod
    def desde_bytes(cls, crudo: bytes) -> "Evento":
        return cls.model_validate_json(crudo)
