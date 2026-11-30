"""Cola de leads pendientes: si el CRM está caído, se reintenta en segundo plano.

El registro en el CRM es idempotente por ``lead_id``, así que reintentar nunca duplica.
"""

import logging
import threading
from collections.abc import Callable
from typing import Any

log = logging.getLogger(__name__)


class ColaPendientes:
    def __init__(self, enviar: Callable[[dict[str, Any]], Any], intervalo_s: float = 10) -> None:
        self._enviar = enviar
        self._intervalo = intervalo_s
        self._pendientes: dict[str, dict[str, Any]] = {}
        self._candado = threading.Lock()
        self._parar = threading.Event()

    def agregar(self, lead: dict[str, Any]) -> None:
        with self._candado:
            self._pendientes[lead["id"]] = lead
        log.warning("lead en cola de pendientes", extra={"datos": {"lead_id": lead["id"]}})

    @property
    def cantidad(self) -> int:
        return len(self._pendientes)

    def reintentar(self) -> None:
        with self._candado:
            lote = list(self._pendientes.values())
        for lead in lote:
            try:
                self._enviar(lead)
            except Exception:
                return  # sigue caído: se intenta en el próximo ciclo
            with self._candado:
                self._pendientes.pop(lead["id"], None)
            log.info("lead pendiente registrado", extra={"datos": {"lead_id": lead["id"]}})

    def iniciar(self) -> None:
        def _bucle() -> None:
            while not self._parar.wait(self._intervalo):
                self.reintentar()

        threading.Thread(target=_bucle, daemon=True, name="pendientes-crm").start()

    def detener(self) -> None:
        self._parar.set()
