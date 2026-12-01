"""Repositorio de citas en memoria, con exclusión mutua para evitar dobles reservas."""

import threading
from datetime import datetime

from agenda.dominio import Cita, EstadoCita, HorarioOcupado


class RepositorioEnMemoria:
    def __init__(self) -> None:
        self._citas: dict[str, Cita] = {}
        self._candado = threading.Lock()

    def reservar(self, cita: Cita) -> None:
        with self._candado:
            if any(
                c.inicio == cita.inicio and c.estado is EstadoCita.AGENDADA
                for c in self._citas.values()
            ):
                raise HorarioOcupado(cita.inicio.isoformat())
            self._citas[cita.id] = cita

    def actualizar(self, cita: Cita) -> None:
        with self._candado:
            self._citas[cita.id] = cita

    def obtener(self, cita_id: str) -> Cita | None:
        return self._citas.get(cita_id)

    def ocupados(self, desde: datetime, hasta: datetime) -> list[datetime]:
        return [
            c.inicio
            for c in self._citas.values()
            if c.estado is EstadoCita.AGENDADA and desde <= c.inicio <= hasta
        ]

    def por_lead(self, lead_id: str) -> list[Cita]:
        return [c for c in self._citas.values() if c.lead_id == lead_id]

    def desde(self, inicio: datetime, limite: int) -> list[Cita]:
        futuras = sorted((c for c in self._citas.values() if c.inicio >= inicio), key=_inicio)
        return futuras[:limite]


def _inicio(c: Cita) -> datetime:
    return c.inicio
