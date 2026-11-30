from fastapi.testclient import TestClient

from comun.eventos import ProductorEnMemoria
from crm.adaptadores.memoria import RepositorioEnMemoria
from crm.api import crear_app
from crm.calificacion import Calificador
from crm.casos_uso import Crm


def cliente(token: str = "") -> TestClient:
    crm = Crm(RepositorioEnMemoria(), Calificador.desde_archivo(), ProductorEnMemoria())
    return TestClient(crear_app(crm, token))


LEAD = {"id": "L-1", "nombre": "Ana", "consentimiento_datos": True, "presupuesto_cop": 3_000_000}


def test_flujo_rest() -> None:
    c = cliente()
    assert c.post("/leads", json=LEAD).status_code == 201
    r = c.patch("/leads/L-1", json={"es_decisor": True})
    assert r.json()["puntaje"] == 50
    assert c.get("/leads").json()[0]["id"] == "L-1"
    assert (
        c.post("/leads/L-1/escalar", json={"motivo": "quiere humano"}).json()["etapa"] == "escalado"
    )


def test_correlation_id_se_devuelve() -> None:
    r = cliente().get("/health", headers={"x-correlation-id": "abc"})
    assert r.headers["x-correlation-id"] == "abc"


def test_validaciones() -> None:
    c = cliente()
    assert c.post("/leads", json={**LEAD, "consentimiento_datos": False}).status_code == 422
    assert c.post("/leads", json={**LEAD, "id": "a b;drop"}).status_code == 422
    assert c.post("/leads", json={**LEAD, "puntaje": 100}).status_code == 422  # campo prohibido
    assert c.get("/leads/nada").status_code == 404


def test_token_interno() -> None:
    c = cliente(token="secreto")
    assert c.get("/leads").status_code == 401
    assert c.get("/leads", headers={"x-api-key": "secreto"}).status_code == 200
    assert c.get("/health").status_code == 200
