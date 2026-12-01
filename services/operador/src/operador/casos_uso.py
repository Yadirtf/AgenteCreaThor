"""Casos de uso del operador: encontrar réplicas colgadas y reiniciarlas (lista blanca)."""

from typing import Any

from operador.politica import AUTOCURABLES, Replica
from operador.puertos import MotorContenedores

SERVICIO = "com.docker.compose.service"
ONEOFF = "com.docker.compose.oneoff"


class Operador:
    def __init__(self, motor: MotorContenedores, proyecto: str) -> None:
        self._motor = motor
        self._proyecto = proyecto

    def no_saludables(self) -> list[tuple[str, Replica]]:
        """Réplicas en ejecución que su healthcheck marca *unhealthy* (lista blanca)."""
        resultado = []
        for c in self._motor.listar(self._proyecto):
            etiquetas = c.get("Labels") or {}
            servicio = etiquetas.get(SERVICIO)
            if etiquetas.get(ONEOFF) == "True" or servicio not in AUTOCURABLES:
                continue
            replica = _replica(c)
            if replica.estado == "running" and replica.salud == "unhealthy":
                resultado.append((servicio, replica))
        return resultado

    def reiniciar_replica(self, replica: Replica) -> None:
        self._motor.reiniciar(replica.id)


def _replica(c: dict[str, Any]) -> Replica:
    detalle = str(c.get("Status", ""))
    salud = next((s for s in ("unhealthy", "healthy", "starting") if f"({s}" in detalle), "")
    return Replica(
        id=str(c["Id"]),
        nombre=str((c.get("Names") or ["?"])[0]).lstrip("/"),
        estado=str(c.get("State", "")),
        salud=salud,
    )
