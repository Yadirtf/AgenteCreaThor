from dobles import Sistema
from fastapi.testclient import TestClient

from gateway.agente_llm.enrutador import Enrutador
from gateway.api import crear_app
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.flujo import Flujo
from gateway.estado_sistema import EstadoSistema
from gateway.limitador import Limitador


def cliente(limitador: Limitador | None = None) -> TestClient:
    s = Sistema()
    app = crear_app(
        s.herramientas,
        Enrutador(Flujo(Contexto(s.herramientas))),
        EstadoSistema({"catalogo": ("grpc", "127.0.0.1:1")}, ""),
        ["http://localhost:8080"],
        limitador,
    )
    return TestClient(app)


def test_chat_mantiene_la_sesion() -> None:
    c = cliente()
    r1 = c.post("/api/chat", json={"texto": ""}).json()
    r2 = c.post("/api/chat", json={"sesion_id": r1["sesion_id"], "texto": "Sí, autorizo"}).json()
    assert r2["sesion_id"] == r1["sesion_id"]
    assert r2["mensajes"] == ["¡Gracias! ¿Cómo te llamas?"]


def test_limite_de_mensajes() -> None:
    c = cliente(Limitador(maximo=2, ventana_s=60))
    sid = c.post("/api/chat", json={}).json()["sesion_id"]
    c.post("/api/chat", json={"sesion_id": sid})
    assert c.post("/api/chat", json={"sesion_id": sid}).status_code == 429


def test_estado_marca_caidos() -> None:
    datos = cliente().get("/api/estado").json()
    assert datos["servicios"] == [{"nombre": "catalogo", "sano": False}]
    assert datos["kafka"] == {"disponible": False}


def test_sirve_la_web() -> None:
    c = cliente()
    assert "Hablar con una asesora" in c.get("/").text
    assert c.get("/panel.html").status_code == 200
