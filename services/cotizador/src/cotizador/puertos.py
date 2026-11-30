"""Puertos del cotizador."""

from typing import Protocol

from cotizador.dominio import Cotizacion, InfoServicio


class FuenteCatalogo(Protocol):
    def obtener(self, servicio_id: str) -> tuple[InfoServicio, bool]:
        """Devuelve el servicio y si vino de la caché (``True``) o del catálogo vivo."""
        ...


class RepositorioCotizaciones(Protocol):
    def guardar(self, cotizacion: Cotizacion) -> None: ...
