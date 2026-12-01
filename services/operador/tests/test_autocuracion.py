from typing import Any

import httpx
import pytest
from dobles_docker import MotorFalso, contenedor

from operador.autocuracion import Autocurador
from operador.casos_uso import ONEOFF, Operador
from operador.docker_api import DockerApi, ErrorDocker


def colgado(servicio: str, numero: int = 1) -> dict[str, Any]:
    return contenedor(servicio, numero, salud="unhealthy")


class Reloj:
    ahora = 1000.0

    def __call__(self) -> float:
        return self.ahora


def test_reinicia_solo_lo_unhealthy_de_la_lista_blanca() -> None:
    motor = MotorFalso(colgado("cotizador"), contenedor("agenda"), colgado("postgres"))
    assert Autocurador(Operador(motor, "p")).revisar() == ["creathor-cotizador-1"]
    assert motor.reiniciados == ["id-cotizador-1"]


def test_ignora_contenedores_de_un_solo_uso() -> None:
    efimero = colgado("crm")
    efimero["Labels"][ONEOFF] = "True"
    assert Autocurador(Operador(MotorFalso(efimero), "p")).revisar() == []


def test_espera_antes_de_volver_a_reiniciar_la_misma_replica() -> None:
    motor = MotorFalso(colgado("crm"))
    reloj = Reloj()
    curador = Autocurador(Operador(motor, "p"), espera_s=120, reloj=reloj)
    curador.revisar()
    reloj.ahora += 60
    assert curador.revisar() == []  # sigue arrancando: no se reinicia en bucle
    reloj.ahora += 61
    assert curador.revisar() == ["creathor-crm-1"]


def test_docker_api_traduce_errores_del_motor() -> None:
    def responder(peticion: httpx.Request) -> httpx.Response:
        if peticion.url.path.endswith("/containers/json"):
            assert "creathor" in peticion.url.params["filters"]
            return httpx.Response(200, json=[{"Id": "x"}])
        return httpx.Response(404, json={"message": "No such container"})

    docker = DockerApi(transporte=httpx.MockTransport(responder))
    assert docker.listar("creathor") == [{"Id": "x"}]
    with pytest.raises(ErrorDocker, match="No such container"):
        docker.reiniciar("x")
