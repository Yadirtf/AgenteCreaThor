"""Casos de uso de la agenda."""

import logging
import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from agenda.disponibilidad import ANTICIPACION_MINIMA, es_horario_laboral, espacios_libres
from agenda.dominio import Cita, CitaNoEncontrada, EstadoCita, HorarioNoDisponible, Modalidad
from agenda.puertos import RepositorioCitas
from comun.eventos import Evento, Productor, TipoEvento

Reloj = Callable[[], datetime]
log = logging.getLogger(__name__)


class Agenda:
    def __init__(
        self,
        repo: RepositorioCitas,
        productor: Productor,
        reloj: Reloj = lambda: datetime.now(UTC),
    ) -> None:
        self._repo = repo
        self._productor = productor
        self._reloj = reloj

    def disponibilidad(self, dias: int = 7) -> list[datetime]:
        ahora = self._reloj()
        ocupados = self._repo.ocupados(ahora, ahora + timedelta(days=dias + 1))
        return espacios_libres(ahora, dias, ocupados)

    def agendar(
        self, lead_id: str, inicio: datetime, modalidad: Modalidad, notas: str = ""
    ) -> Cita:
        if not es_horario_laboral(inicio) or inicio < self._reloj() + ANTICIPACION_MINIMA:
            raise HorarioNoDisponible(inicio.isoformat())
        cita = Cita(f"A-{uuid.uuid4().hex[:8]}", lead_id, inicio, modalidad, notas=notas)
        self._repo.reservar(cita)  # el repositorio garantiza que no haya doble reserva
        self._publicar(TipoEvento.CITA_AGENDADA, cita)
        return cita

    def cancelar(self, cita_id: str) -> Cita:
        cita = self._repo.obtener(cita_id)
        if cita is None:
            raise CitaNoEncontrada(cita_id)
        if cita.estado is EstadoCita.CANCELADA:
            return cita  # idempotente
        cancelada = cita.cancelar()
        self._repo.actualizar(cancelada)
        self._publicar(TipoEvento.CITA_CANCELADA, cancelada)
        return cancelada

    def de_lead(self, lead_id: str) -> list[Cita]:
        return self._repo.por_lead(lead_id)

    def proximas(self, limite: int = 50) -> list[Cita]:
        """Citas desde hoy (incluye las de horas anteriores del día) para el panel."""
        hoy = self._reloj().replace(hour=0, minute=0, second=0, microsecond=0)
        return self._repo.desde(hoy, limite)

    def _publicar(self, tipo: TipoEvento, cita: Cita) -> None:
        try:
            self._productor.publicar(
                Evento(
                    tipo=tipo,
                    lead_id=cita.lead_id,
                    datos={
                        "cita_id": cita.id,
                        "inicio": cita.inicio.isoformat(),
                        "modalidad": cita.modalidad.value,
                    },
                )
            )
        except Exception:
            # La cita ya quedó guardada; el aviso por eventos es secundario.
            log.exception("no se pudo publicar evento de cita")
