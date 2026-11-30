"""Lead y etapas del embudo de ventas (sin I/O)."""

from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any


class Etapa(StrEnum):
    NUEVO = "nuevo"
    COTIZADO = "cotizado"
    CITA_PENDIENTE = "cita_pendiente"
    CITA_AGENDADA = "cita_agendada"
    ESCALADO = "escalado"


@dataclass(frozen=True, slots=True)
class Lead:
    id: str
    nombre: str
    canal: str = "web"
    telefono: str = ""
    negocio: str = ""
    necesidad: str = ""
    presupuesto_cop: int = 0
    urgencia: str = "normal"
    es_decisor: bool = False
    consentimiento_datos: bool = False
    etapa: Etapa = Etapa.NUEVO
    puntaje: int = 0
    calificado: bool = False
    prioridad: str = "normal"
    explicacion: tuple[str, ...] = ()
    ultima_cotizacion: dict[str, Any] = field(default_factory=dict)
    pidio_humano: bool = False
    creado_en: datetime = field(default_factory=lambda: datetime.now(UTC))

    def con(self, **cambios: Any) -> "Lead":
        return replace(self, **cambios)

    def hechos(self) -> dict[str, Any]:
        """Hechos que el motor de calificación conoce de este lead."""
        return {
            "presupuesto_cop": self.presupuesto_cop,
            "urgencia": self.urgencia,
            "es_decisor": self.es_decisor,
            "cotizado": bool(self.ultima_cotizacion),
            "cita_agendada": self.etapa is Etapa.CITA_AGENDADA,
            "pidio_humano": self.pidio_humano,
        }


class LeadNoEncontrado(LookupError):
    pass


class SinConsentimiento(ValueError):
    """Ley 1581 de 2012: no se guardan datos personales sin autorización."""
