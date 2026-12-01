"""Autocuración: reinicia las réplicas que su healthcheck marca *unhealthy*.

Docker ya reinicia un contenedor cuyo proceso termina (``restart: unless-stopped``), pero no
uno que sigue vivo y dejó de responder (colgado, bloqueado). Este vigilante cierra ese hueco
respetando la misma lista blanca del panel y con un tiempo de espera entre reinicios de la
misma réplica, para no entrar en un bucle mientras arranca.
"""

import logging
import threading
import time
from collections import deque
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

from operador.casos_uso import Operador
from operador.docker_api import ErrorDocker

log = logging.getLogger(__name__)


class Autocurador:
    def __init__(
        self,
        operador: Operador,
        intervalo_s: float = 30,
        espera_s: float = 120,
        reloj: Callable[[], float] = time.monotonic,
    ) -> None:
        self._operador = operador
        self._intervalo = intervalo_s
        self._espera = espera_s
        self._reloj = reloj
        self._ultimo: dict[str, float] = {}
        self._historial: deque[dict[str, Any]] = deque(maxlen=50)
        self._candado = threading.Lock()

    def revisar(self) -> list[str]:
        """Una pasada: reinicia lo que esté *unhealthy* y devuelve los contenedores tocados."""
        reiniciados = []
        ahora = self._reloj()
        for servicio, replica in self._operador.no_saludables():
            if ahora - self._ultimo.get(replica.id, -self._espera) < self._espera:
                continue
            self._ultimo[replica.id] = ahora
            try:
                self._operador.reiniciar_replica(replica)
                exito, resultado = True, "reiniciado"
            except ErrorDocker as error:
                exito, resultado = False, str(error)
            log.warning("autocuración: %s %s (%s)", replica.nombre, resultado, servicio)
            with self._candado:
                self._historial.appendleft(
                    {
                        "fecha": datetime.now(UTC).isoformat(timespec="seconds"),
                        "servicio": servicio,
                        "contenedor": replica.nombre,
                        "resultado": resultado,
                        "exito": exito,
                    }
                )
            reiniciados.append(replica.nombre)
        return reiniciados

    def historial(self) -> list[dict[str, Any]]:
        with self._candado:
            return list(self._historial)

    def iniciar(self) -> None:
        threading.Thread(target=self._bucle, name="autocuracion", daemon=True).start()
        log.info("autocuración activa: revisa cada %.0f s", self._intervalo)

    def _bucle(self) -> None:
        while True:
            time.sleep(self._intervalo)
            try:
                self.revisar()
            except Exception:  # el vigilante nunca debe morir por un error puntual
                log.exception("fallo en la pasada de autocuración")
