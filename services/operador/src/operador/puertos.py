"""Puerto hacia el motor de contenedores (Docker Engine API en producción)."""

from typing import Any, Protocol


class MotorContenedores(Protocol):
    def listar(self, proyecto: str) -> list[dict[str, Any]]:
        """Contenedores del proyecto de Compose (incluye detenidos), formato /containers/json."""
        ...

    def reiniciar(self, contenedor_id: str) -> None: ...
