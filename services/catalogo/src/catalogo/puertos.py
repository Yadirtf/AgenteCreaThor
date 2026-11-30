"""Puerto de persistencia del catálogo."""

from collections.abc import Iterable
from typing import Protocol

from catalogo.dominio import Servicio


class RepositorioCatalogo(Protocol):
    def obtener(self, servicio_id: str) -> Servicio | None: ...

    def listar(self) -> Iterable[Servicio]: ...
