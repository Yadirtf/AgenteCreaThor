from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from operador.api import crear_app
from operador.casos_uso import NUMERO, SERVICIO, Operador
from operador.docker_api import DockerApi, ErrorDocker
from operador.politica import AccionNoPermitida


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


def test_lista_servicios_visibles_con_salud_y_permisos() -> None:
    motor = MotorFalso(contenedor("notificaciones"), contenedor("gateway"), contenedor("otro"))
    datos = Operador(motor, "creathor").servicios()
    assert set(datos) == {"gateway", "notificaciones"}
    assert datos["notificaciones"]["max_replicas"] == 3
    assert datos["notificaciones"]["replicas"][0]["salud"] == "healthy"
    assert datos["gateway"]["gestionable"] is False


def test_reinicia_todas_las_replicas() -> None:
    motor = MotorFalso(contenedor("crm-consumidor", 1), contenedor("crm-consumidor", 2))
    Operador(motor, "p").ejecutar("crm-consumidor", "reiniciar")
    assert motor.acciones == [
        ("id-crm-consumidor-1", "restart"),
        ("id-crm-consumidor-2", "restart"),
    ]


@pytest.mark.parametrize(("servicio", "accion"), [("postgres", "detener"), ("crm", "borrar")])
def test_lista_blanca_bloquea_lo_demas(servicio: str, accion: str) -> None:
    motor = MotorFalso(contenedor(servicio))
    with pytest.raises(AccionNoPermitida):
        Operador(motor, "p").ejecutar(servicio, accion)
    assert motor.acciones == []


def test_escalar_clona_la_replica_sin_puertos_publicados() -> None:
    motor = MotorFalso(contenedor("notificaciones"))
    nombres = Operador(motor, "creathor").escalar("notificaciones", 3)
    assert nombres == ["creathor-notificaciones-1", "creathor-notificaciones-2",
                       "creathor-notificaciones-3"]  # fmt: skip
    _, spec = motor.creados[0]
    assert spec["Labels"][NUMERO] == "2" and spec["HostConfig"]["PortBindings"] == {}
    assert spec["NetworkingConfig"]["EndpointsConfig"]["creathor_default"]["Aliases"] == [
        "notificaciones"
    ]
    assert ("nuevo-creathor-notificaciones-2", "start") in motor.acciones


def test_reducir_elimina_las_ultimas_replicas() -> None:
    motor = MotorFalso(*(contenedor("notificaciones", n) for n in (1, 2, 3)))
    Operador(motor, "p").escalar("notificaciones", 1)
    assert motor.acciones == [
        ("id-notificaciones-2", "eliminar"),
        ("id-notificaciones-3", "eliminar"),
    ]


@pytest.mark.parametrize(("servicio", "replicas"), [("catalogo", 2), ("notificaciones", 4)])
def test_escala_fuera_de_politica(servicio: str, replicas: int) -> None:
    with pytest.raises(AccionNoPermitida):
        Operador(MotorFalso(contenedor(servicio)), "p").escalar(servicio, replicas)


def test_api_exige_token_y_traduce_errores() -> None:
    motor = MotorFalso(contenedor("agenda"))
    c = TestClient(crear_app(Operador(motor, "p"), "secreto"))
    assert c.get("/servicios").status_code == 401
    cabecera = {"x-api-key": "secreto"}
    assert "agenda" in c.get("/servicios", headers=cabecera).json()
    assert c.post("/servicios/postgres/detener", headers=cabecera).status_code == 403
    assert c.post("/servicios/catalogo/reiniciar", headers=cabecera).status_code == 404
    r = c.post("/servicios/agenda/detener", headers=cabecera)
    assert r.json() == {"contenedores": ["creathor-agenda-1"]}


def test_sin_token_no_arranca() -> None:
    with pytest.raises(ValueError, match="TOKEN"):
        crear_app(Operador(MotorFalso(), "p"), "")


def test_docker_api_traduce_errores_del_motor() -> None:
    def responder(peticion: httpx.Request) -> httpx.Response:
        if peticion.url.path.endswith("/containers/json"):
            assert "creathor" in peticion.url.params["filters"]
            return httpx.Response(200, json=[{"Id": "x"}])
        return httpx.Response(404, json={"message": "No such container"})

    docker = DockerApi(transporte=httpx.MockTransport(responder))
    assert docker.listar("creathor") == [{"Id": "x"}]
    with pytest.raises(ErrorDocker, match="No such container"):
        docker.accion("x", "restart")
