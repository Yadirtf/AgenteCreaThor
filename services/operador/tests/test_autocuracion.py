from typing import Any

from dobles_docker import MotorFalso, contenedor
from fastapi.testclient import TestClient

from operador.api import crear_app
from operador.autocuracion import Autocurador
from operador.casos_uso import Operador


def colgado(servicio: str, numero: int = 1) -> dict[str, Any]:
    c = contenedor(servicio, numero)
    c["Status"] = "Up 5 minutes (unhealthy)"
    return c


class Reloj:
    ahora = 1000.0

    def __call__(self) -> float:
        return self.ahora


def test_reinicia_solo_lo_unhealthy_de_la_lista_blanca() -> None:
    motor = MotorFalso(colgado("cotizador"), contenedor("agenda"), colgado("postgres"))
    curador = Autocurador(Operador(motor, "p"))
    assert curador.revisar() == ["creathor-cotizador-1"]
    assert motor.acciones == [("id-cotizador-1", "restart")]
    assert curador.historial()[0]["servicio"] == "cotizador"


def test_espera_antes_de_volver_a_reiniciar_la_misma_replica() -> None:
    motor = MotorFalso(colgado("crm"))
    reloj = Reloj()
    curador = Autocurador(Operador(motor, "p"), espera_s=120, reloj=reloj)
    curador.revisar()
    reloj.ahora += 60
    assert curador.revisar() == []  # sigue arrancando: no se reinicia en bucle
    reloj.ahora += 61
    assert curador.revisar() == ["creathor-crm-1"]


def test_api_expone_el_historial() -> None:
    motor = MotorFalso(colgado("agenda"))
    curador = Autocurador(Operador(motor, "p"))
    curador.revisar()
    c = TestClient(crear_app(Operador(motor, "p"), "s", curador))
    assert c.get("/autocuracion").status_code == 401
    datos = c.get("/autocuracion", headers={"x-api-key": "s"}).json()
    assert datos["activa"] and datos["historial"][0]["contenedor"] == "creathor-agenda-1"


def test_congelar_envia_sigstop() -> None:
    motor = MotorFalso(contenedor("cotizador"))
    Operador(motor, "p").ejecutar("cotizador", "congelar")
    assert motor.acciones == [("id-cotizador-1", "freeze")]
