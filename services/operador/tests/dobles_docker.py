"""Dobles del motor de contenedores (Docker) para las pruebas del operador."""

from typing import Any

from operador.casos_uso import SERVICIO


def contenedor(servicio: str, numero: int = 1, salud: str = "healthy") -> dict[str, Any]:
    return {
        "Id": f"id-{servicio}-{numero}",
        "Names": [f"/creathor-{servicio}-{numero}"],
        "State": "running",
        "Status": f"Up 2 minutes ({salud})",
        "Labels": {SERVICIO: servicio},
    }


class MotorFalso:
    def __init__(self, *contenedores: dict[str, Any]) -> None:
        self.contenedores = list(contenedores)
        self.reiniciados: list[str] = []

    def listar(self, proyecto: str) -> list[dict[str, Any]]:
        return self.contenedores

    def reiniciar(self, contenedor_id: str) -> None:
        self.reiniciados.append(contenedor_id)
