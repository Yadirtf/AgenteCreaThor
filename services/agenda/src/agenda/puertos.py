"""Puertos de la agenda."""

from datetime import datetime
from typing import Protocol

from agenda.dominio import Cita


class RepositorioCitas(Protocol):
    def reservar(self, cita: Cita) -> None:
        """Guarda la cita; lanza HorarioOcupado si ya hay una cita activa a esa hora."""
        ...

    def actualizar(self, cita: Cita) -> None: ...

    def obtener(self, cita_id: str) -> Cita | None: ...

    def ocupados(self, desde: datetime, hasta: datetime) -> list[datetime]: ...

    def por_lead(self, lead_id: str) -> list[Cita]: ...

    def desde(self, inicio: datetime, limite: int) -> list[Cita]:
        """Citas (de cualquier estado) que empiezan desde ``inicio``, en orden."""
        ...
