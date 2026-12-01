"""Puerto hacia el motor de contenedores (Docker Engine API en producción)."""

from typing import Any, Protocol


class MotorContenedores(Protocol):
    def listar(self, proyecto: str) -> list[dict[str, Any]]:
        """Contenedores del proyecto de Compose (incluye detenidos), formato /containers/json."""
        ...

    def inspeccionar(self, contenedor_id: str) -> dict[str, Any]: ...

    def accion(self, contenedor_id: str, accion: str) -> None:
        """``accion``: restart, stop, start o freeze (SIGSTOP al proceso principal)."""
        ...

    def crear(self, nombre: str, especificacion: dict[str, Any]) -> str: ...

    def eliminar(self, contenedor_id: str) -> None: ...
