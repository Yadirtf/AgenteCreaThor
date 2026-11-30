"""Repositorio en memoria: pruebas y arranque sin base de datos."""

from collections.abc import Iterable

from catalogo.dominio import Servicio


class RepositorioEnMemoria:
    def __init__(self, servicios: Iterable[Servicio]) -> None:
        self._servicios = {s.id: s for s in servicios}

    def obtener(self, servicio_id: str) -> Servicio | None:
        return self._servicios.get(servicio_id)

    def listar(self) -> list[Servicio]:
        return list(self._servicios.values())
