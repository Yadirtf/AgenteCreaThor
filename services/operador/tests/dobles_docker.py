"""Dobles del motor de contenedores (Docker) para las pruebas del operador."""

from typing import Any

from operador.casos_uso import NUMERO, SERVICIO


def contenedor(servicio: str, numero: int = 1, estado: str = "running") -> dict[str, Any]:
    return {
        "Id": f"id-{servicio}-{numero}",
        "Names": [f"/creathor-{servicio}-{numero}"],
        "State": estado,
        "Status": "Up 2 minutes (healthy)" if estado == "running" else "Exited (0)",
        "Labels": {SERVICIO: servicio, NUMERO: str(numero), "x": "y"},
    }


class MotorFalso:
    def __init__(self, *contenedores: dict[str, Any]) -> None:
        self.contenedores = list(contenedores)
        self.acciones: list[tuple[str, str]] = []
        self.creados: list[tuple[str, dict[str, Any]]] = []

    def listar(self, proyecto: str) -> list[dict[str, Any]]:
        return self.contenedores

    def inspeccionar(self, contenedor_id: str) -> dict[str, Any]:
        c = next(c for c in self.contenedores if c["Id"] == contenedor_id)
        return {
            "Config": {"Image": "img", "Cmd": ["python"], "Labels": c["Labels"], "Env": ["A=1"]},
            "HostConfig": {"Memory": 1, "PortBindings": {"80/tcp": [{}]}},
            "NetworkSettings": {"Networks": {"creathor_default": {}}},
        }

    def accion(self, contenedor_id: str, accion: str) -> None:
        self.acciones.append((contenedor_id, accion))

    def crear(self, nombre: str, especificacion: dict[str, Any]) -> str:
        self.creados.append((nombre, especificacion))
        servicio = especificacion["Labels"][SERVICIO]
        self.contenedores.append(contenedor(servicio, int(especificacion["Labels"][NUMERO])))
        return f"nuevo-{nombre}"

    def eliminar(self, contenedor_id: str) -> None:
        self.contenedores = [c for c in self.contenedores if c["Id"] != contenedor_id]
        self.acciones.append((contenedor_id, "eliminar"))
