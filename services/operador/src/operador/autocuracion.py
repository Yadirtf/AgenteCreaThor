"""Autocuración: reinicia las réplicas que su healthcheck marca *unhealthy*.

Docker ya reinicia un contenedor cuyo proceso termina (``restart: unless-stopped``), pero no
uno que sigue vivo y dejó de responder (colgado, bloqueado). Este vigilante cierra ese hueco
con una lista blanca de servicios y un tiempo de espera entre reinicios de la misma réplica,
para no entrar en un bucle mientras arranca.
"""

import logging
import time
from collections.abc import Callable

from operador.casos_uso import Operador
from operador.docker_api import ErrorDocker

log = logging.getLogger(__name__)


class Autocurador:
    def __init__(
        self,
        operador: Operador,
        intervalo_s: float = 15,
        espera_s: float = 120,
        reloj: Callable[[], float] = time.monotonic,
    ) -> None:
        self._operador = operador
        self._intervalo = intervalo_s
        self._espera = espera_s
        self._reloj = reloj
        self._ultimo: dict[str, float] = {}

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
                log.warning("autocuración: %s reiniciado (%s)", replica.nombre, servicio)
            except ErrorDocker as error:
                log.error("autocuración: %s no se pudo reiniciar: %s", replica.nombre, error)
            reiniciados.append(replica.nombre)
        return reiniciados

    def vigilar(self) -> None:
        """Bucle principal del servicio: una pasada cada ``intervalo_s`` segundos."""
        log.info("autocuración activa: revisa cada %.0f s", self._intervalo)
        while True:
            time.sleep(self._intervalo)
            try:
                self.revisar()
            except Exception:  # el vigilante nunca debe morir por un error puntual
                log.exception("fallo en la pasada de autocuración")
