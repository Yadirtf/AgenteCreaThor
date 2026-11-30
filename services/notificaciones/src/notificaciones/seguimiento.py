"""Seguimiento a 48 h: recuerda al ingeniero los leads que cotizaron y no agendaron.

Máximo 2 recordatorios por lead (a las 48 h y a las 96 h). Agendar una cita o
escalar al humano cancela el seguimiento.
"""

import logging
import threading
import time
from collections.abc import Callable
from typing import Any

from comun.eventos import Evento
from notificaciones.puertos import AgendaSeguimientos, Canal

log = logging.getLogger(__name__)
MAX_RECORDATORIOS = 2


class Seguidor:
    def __init__(
        self,
        agenda: AgendaSeguimientos,
        canal: Canal,
        espera_s: float = 48 * 3600,
        reloj: Callable[[], float] = time.time,
    ) -> None:
        self._agenda = agenda
        self._canal = canal
        self._espera = espera_s
        self._reloj = reloj

    def programar(self, evento: Evento) -> None:
        datos = {
            "servicio": evento.datos.get("servicio_nombre", evento.datos.get("servicio", "")),
            "cotizacion_id": evento.datos.get("cotizacion_id", ""),
        }
        self._agenda.programar(evento.lead_id, self._reloj() + self._espera, datos, intento=1)

    def cancelar(self, lead_id: str) -> None:
        self._agenda.cancelar(lead_id)

    def revisar(self) -> int:
        """Envía los recordatorios vencidos. Devuelve cuántos envió."""
        enviados = 0
        for lead_id, datos, intento in self._agenda.vencidos(self._reloj()):
            try:
                self._canal.enviar(_mensaje(lead_id, datos, intento, self._espera))
            except Exception:
                log.exception("no se pudo enviar el seguimiento; se reintenta en el próximo ciclo")
                self._agenda.programar(lead_id, self._reloj(), datos, intento)
                continue
            enviados += 1
            if intento < MAX_RECORDATORIOS:
                self._agenda.programar(lead_id, self._reloj() + self._espera, datos, intento + 1)
        return enviados

    def iniciar(self, intervalo_s: float = 30) -> None:
        def _bucle() -> None:
            while True:
                time.sleep(intervalo_s)
                try:
                    self.revisar()
                except Exception:
                    log.exception("fallo revisando seguimientos")

        threading.Thread(target=_bucle, daemon=True, name="seguimientos").start()


def _mensaje(lead_id: str, datos: dict[str, Any], intento: int, espera_s: float) -> str:
    return (
        f"⏰ Seguimiento {intento}/{MAX_RECORDATORIOS} · {lead_id}\n"
        f"Cotizó {datos.get('servicio', '')} ({datos.get('cotizacion_id', '')}) "
        f"hace ~{_duracion(espera_s * intento)} "
        "y no ha agendado. Escríbele para retomar."
    )


def _duracion(segundos: float) -> str:
    return f"{round(segundos / 3600)} h" if segundos >= 3600 else f"{round(segundos / 60)} min"
