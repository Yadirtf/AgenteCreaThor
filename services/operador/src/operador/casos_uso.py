"""Casos de uso del operador: ver réplicas, ejecutar acciones y escalar (con lista blanca)."""

import logging
from dataclasses import asdict
from typing import Any

from operador.politica import (
    ESCALABLES,
    GESTIONABLES,
    VISIBLES,
    Accion,
    Replica,
    ServicioNoEncontrado,
    validar_accion,
    validar_escala,
)
from operador.puertos import MotorContenedores

log = logging.getLogger(__name__)

SERVICIO = "com.docker.compose.service"
NUMERO = "com.docker.compose.container-number"
ONEOFF = "com.docker.compose.oneoff"
_VERBO = {
    Accion.REINICIAR: "restart",
    Accion.DETENER: "stop",
    Accion.INICIAR: "start",
    Accion.CONGELAR: "freeze",
}
_CAMPOS_CONFIG = ("Image", "Cmd", "Entrypoint", "Env", "WorkingDir", "User", "Healthcheck")


class Operador:
    def __init__(self, motor: MotorContenedores, proyecto: str) -> None:
        self._motor = motor
        self._proyecto = proyecto

    def servicios(self) -> dict[str, dict[str, Any]]:
        """Réplicas de cada servicio visible, con lo que el panel puede hacer con él."""
        resultado: dict[str, dict[str, Any]] = {}
        for nombre, replicas in sorted(self._por_servicio().items()):
            if nombre not in VISIBLES:
                continue
            resultado[nombre] = {
                "replicas": [asdict(r) for r in replicas],
                "gestionable": nombre in GESTIONABLES,
                "max_replicas": ESCALABLES.get(nombre, 0),
            }
        return resultado

    def ejecutar(self, servicio: str, accion: str) -> list[str]:
        verbo = _VERBO[validar_accion(servicio, accion)]
        replicas = self._replicas(servicio)
        for r in replicas:
            self._motor.accion(r.id, verbo)
        log.info("acción %s sobre %s (%d réplicas)", accion, servicio, len(replicas))
        return [r.nombre for r in replicas]

    def escalar(self, servicio: str, deseadas: int) -> list[str]:
        validar_escala(servicio, deseadas)
        replicas = self._replicas(servicio)
        if deseadas < len(replicas):
            sobrantes = replicas[deseadas:]
            for r in sobrantes:
                self._motor.eliminar(r.id)
            log.info("%s reducido a %d réplicas", servicio, deseadas)
            return [r.nombre for r in replicas[:deseadas]]
        plantilla = self._motor.inspeccionar(replicas[0].id)
        usados = {r.numero for r in replicas}
        nuevos = [n for n in range(1, deseadas + len(usados) + 1) if n not in usados]
        nombres = [r.nombre for r in replicas]
        for numero in nuevos[: deseadas - len(replicas)]:
            nombre = f"{self._proyecto}-{servicio}-{numero}"
            nuevo_id = self._motor.crear(nombre, _clonar(plantilla, servicio, numero))
            self._motor.accion(nuevo_id, "start")
            nombres.append(nombre)
        log.info("%s escalado a %d réplicas", servicio, deseadas)
        return nombres

    def no_saludables(self) -> list[tuple[str, Replica]]:
        """Réplicas en ejecución que su healthcheck marca *unhealthy* (lista blanca)."""
        return [
            (servicio, r)
            for servicio, replicas in self._por_servicio().items()
            if servicio in GESTIONABLES
            for r in replicas
            if r.estado == "running" and r.salud == "unhealthy"
        ]

    def reiniciar_replica(self, replica: Replica) -> None:
        self._motor.accion(replica.id, "restart")

    def _replicas(self, servicio: str) -> list[Replica]:
        replicas = self._por_servicio().get(servicio, [])
        if not replicas:
            raise ServicioNoEncontrado(servicio)
        return replicas

    def _por_servicio(self) -> dict[str, list[Replica]]:
        grupos: dict[str, list[Replica]] = {}
        for c in self._motor.listar(self._proyecto):
            etiquetas = c.get("Labels") or {}
            if etiquetas.get(ONEOFF) == "True" or SERVICIO not in etiquetas:
                continue
            grupos.setdefault(etiquetas[SERVICIO], []).append(_replica(c))
        for replicas in grupos.values():
            replicas.sort(key=lambda r: r.numero)
        return grupos


def _replica(c: dict[str, Any]) -> Replica:
    detalle = str(c.get("Status", ""))
    salud = next((s for s in ("unhealthy", "healthy", "starting") if f"({s}" in detalle), "")
    return Replica(
        id=str(c["Id"]),
        nombre=str((c.get("Names") or ["?"])[0]).lstrip("/"),
        numero=int((c.get("Labels") or {}).get(NUMERO, "1")),
        estado=str(c.get("State", "")),
        salud=salud,
        detalle=detalle,
    )


def _clonar(info: dict[str, Any], servicio: str, numero: int) -> dict[str, Any]:
    """Especificación de una réplica nueva igual a ``info`` (como hace ``--scale``)."""
    config = info["Config"]
    especificacion = {k: config[k] for k in _CAMPOS_CONFIG if config.get(k) is not None}
    especificacion["Labels"] = {**(config.get("Labels") or {}), NUMERO: str(numero)}
    especificacion["HostConfig"] = {**info["HostConfig"], "PortBindings": {}}
    redes = (info.get("NetworkSettings") or {}).get("Networks") or {}
    especificacion["NetworkingConfig"] = {
        "EndpointsConfig": {red: {"Aliases": [servicio]} for red in redes}
    }
    return especificacion
