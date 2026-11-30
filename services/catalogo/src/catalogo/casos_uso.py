"""Casos de uso del catálogo: orquestan dominio y repositorio."""

from collections.abc import Iterator

from catalogo.dominio import Filtro, Servicio, ServicioNoEncontrado
from catalogo.puertos import RepositorioCatalogo


class Catalogo:
    def __init__(self, repositorio: RepositorioCatalogo) -> None:
        self._repo = repositorio

    def obtener(self, servicio_id: str) -> Servicio:
        servicio = self._repo.obtener(servicio_id)
        if servicio is None:
            raise ServicioNoEncontrado(servicio_id)
        return servicio

    def buscar(self, filtro: Filtro) -> Iterator[Servicio]:
        return (s for s in self._repo.listar() if filtro.acepta(s))
