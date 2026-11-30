"""Citas y reglas de disponibilidad (sin I/O)."""

from dataclasses import dataclass, replace
from datetime import datetime
from enum import StrEnum
from zoneinfo import ZoneInfo

ZONA = ZoneInfo("America/Bogota")


class Modalidad(StrEnum):
    VIDEOLLAMADA = "videollamada"
    PRESENCIAL_VILLAGARZON = "presencial_villagarzon"
    PRESENCIAL_MOCOA = "presencial_mocoa"


class EstadoCita(StrEnum):
    AGENDADA = "agendada"
    CANCELADA = "cancelada"


@dataclass(frozen=True, slots=True)
class Cita:
    id: str
    lead_id: str
    inicio: datetime
    modalidad: Modalidad
    estado: EstadoCita = EstadoCita.AGENDADA
    notas: str = ""

    def cancelar(self) -> "Cita":
        return replace(self, estado=EstadoCita.CANCELADA)


class HorarioOcupado(ValueError):
    pass


class HorarioNoDisponible(ValueError):
    """Fuera del horario laboral o en el pasado."""


class CitaNoEncontrada(LookupError):
    pass
