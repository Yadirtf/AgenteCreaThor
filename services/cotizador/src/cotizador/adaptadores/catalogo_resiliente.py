"""Fuente de catálogo con plan B: si el catálogo falla, usa la última copia en caché."""

import logging
from typing import Protocol

from cotizador.adaptadores.cache import CacheCatalogo
from cotizador.dominio import CatalogoNoDisponible, InfoServicio, ServicioDesconocido

log = logging.getLogger(__name__)


class ClienteCatalogo(Protocol):
    def obtener(self, servicio_id: str) -> InfoServicio: ...


class CatalogoResiliente:
    def __init__(self, cliente: ClienteCatalogo, cache: CacheCatalogo) -> None:
        self._cliente = cliente
        self._cache = cache

    def obtener(self, servicio_id: str) -> tuple[InfoServicio, bool]:
        try:
            servicio = self._cliente.obtener(servicio_id)
        except ServicioDesconocido:
            raise
        except Exception as error:
            log.warning(
                "catálogo no disponible, usando caché",
                extra={"datos": {"causa": type(error).__name__}},
            )
            return self._desde_cache(servicio_id), True
        self._guardar_en_cache(servicio)
        return servicio, False

    def _desde_cache(self, servicio_id: str) -> InfoServicio:
        try:
            servicio = self._cache.leer(servicio_id)
        except Exception as error:
            raise CatalogoNoDisponible(servicio_id) from error
        if servicio is None:
            raise CatalogoNoDisponible(servicio_id)
        return servicio

    def _guardar_en_cache(self, servicio: InfoServicio) -> None:
        try:
            self._cache.guardar(servicio)
        except Exception:
            log.warning("no se pudo actualizar la caché del catálogo")
