"""Errores de los clientes de microservicios."""


class ServicioNoDisponible(RuntimeError):
    """El microservicio no respondió a tiempo o está caído."""

    def __init__(self, servicio: str) -> None:
        super().__init__(f"{servicio} no disponible")
        self.servicio = servicio


class NoEncontrado(LookupError):
    pass


class Conflicto(ValueError):
    pass
