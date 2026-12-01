import socket
import threading
from typing import Any

import httpx
import pytest
from dobles import Sistema
from fastapi.testclient import TestClient

from gateway.admin import topologia
from gateway.admin.autenticacion import COOKIE, Autenticador
from gateway.admin.panel import PanelAdmin
from gateway.agente_llm.enrutador import Enrutador
from gateway.api import crear_app
from gateway.clientes.errores import ServicioNoDisponible
from gateway.clientes.operador import ClienteOperador
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.flujo import Flujo
from gateway.estado_sistema import EstadoSistema, redis_sano, tcp_sano

CSRF = {"x-creathor-admin": "1"}


class CrmFalso:
    def listar(self) -> list[dict[str, Any]]:
        return [{"id": "L-1", "nombre": "Ana", "ultima_cotizacion": {"precio_min_cop": 1}}]


class AgendaFalsa:
    caida = False

    def proximas(self, limite: int = 50) -> list[dict[str, Any]]:
        if self.caida:
            raise ServicioNoDisponible("agenda")
        return [{"id": "A-1", "lead_id": "L-1", "estado": "agendada"}]

    def cancelar(self, cita_id: str) -> dict[str, Any]:
        return {"id": cita_id, "estado": "cancelada"}


class NotificacionesFalsas:
    def probar_telegram(self) -> dict[str, Any]:
        return {"exito": False, "lineas": ["✗ Faltan TELEGRAM_TOKEN"]}


def operador_falso(vistos: list[str]) -> ClienteOperador:
    def responder(peticion: httpx.Request) -> httpx.Response:
        vistos.append(f"{peticion.method} {peticion.url.path}")
        if peticion.url.path == "/autocuracion":
            historial = [
                {
                    "fecha": "2026-01-01T00:00:00+00:00",
                    "servicio": "crm",
                    "contenedor": "p-crm-1",
                    "resultado": "reiniciado",
                    "exito": True,
                }
            ]
            return httpx.Response(200, json={"activa": True, "historial": historial})
        if peticion.url.path == "/servicios":
            return httpx.Response(200, json={"agenda": {"replicas": [], "gestionable": True}})
        if "postgres" in peticion.url.path:
            return httpx.Response(403, json={"detail": "«postgres» no se gestiona desde el panel"})
        return httpx.Response(200, json={"contenedores": ["p-agenda-1"]})

    return ClienteOperador("http://operador", "t", transporte=httpx.MockTransport(responder))


def cliente(clave: str = "secreta", vistos: list[str] | None = None) -> TestClient:
    s = Sistema()
    estado = EstadoSistema({"catalogo": ("grpc", "127.0.0.1:1")}, "")
    panel = PanelAdmin(
        estado,
        CrmFalso(),
        AgendaFalsa(),
        NotificacionesFalsas(),
        operador_falso([] if vistos is None else vistos),
    )
    app = crear_app(
        s.herramientas,
        Enrutador(Flujo(Contexto(s.herramientas))),
        estado,
        ["http://localhost:8080"],
        admin=(panel, Autenticador("admin", clave)),
    )
    return TestClient(app)


def con_sesion(vistos: list[str] | None = None) -> TestClient:
    c = cliente(vistos=vistos)
    r = c.post("/api/admin/sesion", json={"usuario": "admin", "clave": "secreta"})
    assert r.status_code == 200
    assert "httponly" in r.headers["set-cookie"].lower()
    assert "samesite=strict" in r.headers["set-cookie"].lower()
    return c


def test_sin_clave_el_panel_queda_deshabilitado() -> None:
    r = cliente(clave="").post("/api/admin/sesion", json={"usuario": "admin", "clave": ""})
    assert r.status_code == 503 and "ADMIN_CLAVE" in r.json()["detail"]


def test_clave_incorrecta_y_limite_de_intentos() -> None:
    c = cliente()
    malas = [
        c.post("/api/admin/sesion", json={"usuario": "admin", "clave": "x"}).status_code
        for _ in range(6)
    ]
    assert malas == [401] * 5 + [429]


def test_sin_sesion_no_hay_datos() -> None:
    c = cliente()
    assert c.get("/api/admin/vista").status_code == 401
    c.cookies.set(COOKIE, "YWRtaW58OTk5OTk5OTk5OXxmaXJtYQ==", path="/api/admin")  # falsificada
    assert c.get("/api/admin/leads").status_code == 401


def test_vista_trae_topologia_estado_y_docker() -> None:
    r = con_sesion().get("/api/admin/vista")
    assert r.headers["cache-control"] == "no-store"
    datos = r.json()
    assert {n["id"] for n in datos["topologia"]["nodos"]} >= {"gateway", "kafka", "agenda"}
    assert datos["estado"]["servicios"] == [{"nombre": "catalogo", "sano": False}]
    assert datos["docker"]["disponible"] is True
    assert datos["docker"]["autocuracion"] == {"activa": True, "reinicios": 1}


def test_leads_y_citas() -> None:
    c = con_sesion()
    assert c.get("/api/admin/leads").json()[0]["nombre"] == "Ana"
    assert c.get("/api/admin/citas").json()[0]["id"] == "A-1"
    r = c.delete("/api/admin/citas/A-1", headers=CSRF)
    assert r.json()["estado"] == "cancelada"


def test_acciones_exigen_cabecera_anti_csrf() -> None:
    vistos: list[str] = []
    c = con_sesion(vistos)
    assert c.post("/api/admin/servicios/agenda/reiniciar").status_code == 403
    assert not any("reiniciar" in v for v in vistos)


def test_accion_se_reenvia_al_operador_y_queda_en_la_bitacora() -> None:
    vistos: list[str] = []
    c = con_sesion(vistos)
    r = c.post("/api/admin/servicios/agenda/reiniciar", headers=CSRF)
    assert r.json() == {"contenedores": ["p-agenda-1"]}
    assert "POST /servicios/agenda/reiniciar" in vistos
    rechazada = c.post("/api/admin/servicios/postgres/detener", headers=CSRF)
    assert rechazada.status_code == 400 and "no se gestiona" in rechazada.json()["detail"]
    bitacora = c.get("/api/admin/bitacora").json()
    assert [(b["accion"], b["exito"]) for b in bitacora] == [
        ("detener postgres", False),
        ("reiniciar agenda", True),
        ("reiniciar p-crm-1 (no respondía)", True),  # autocuración del operador
    ]


def test_escalar_valida_el_cuerpo_y_el_nombre() -> None:
    vistos: list[str] = []
    c = con_sesion(vistos)
    assert c.put("/api/admin/servicios/agenda/replicas", json={"replicas": 0},
                 headers=CSRF).status_code == 422  # fmt: skip
    assert c.put("/api/admin/servicios/AGENDA;rm/replicas", json={"replicas": 2},
                 headers=CSRF).status_code in {404, 422}  # fmt: skip
    assert c.put("/api/admin/servicios/notificaciones/replicas", json={"replicas": 2},
                 headers=CSRF).status_code == 200  # fmt: skip
    assert "PUT /servicios/notificaciones/replicas" in vistos


def test_probar_telegram_devuelve_el_diagnostico() -> None:
    r = con_sesion().post("/api/admin/telegram/prueba", headers=CSRF).json()
    assert r["exito"] is False and "TELEGRAM_TOKEN" in r["lineas"][0]


def test_cerrar_sesion() -> None:
    c = con_sesion()
    c.delete("/api/admin/sesion")
    assert c.get("/api/admin/vista").status_code == 401


def test_sirve_el_panel_admin() -> None:
    assert "Panel administrativo" in cliente().get("/admin.html").text


def test_topologia_es_coherente() -> None:
    ids = {n.id for n in topologia.NODOS}
    assert len(ids) == len(topologia.NODOS)
    assert all(c.de in ids and c.a in ids for c in topologia.CONEXIONES)
    assert set(topologia.GRUPOS_KAFKA) <= ids


@pytest.fixture
def servidor_pong() -> Any:
    escucha = socket.create_server(("127.0.0.1", 0))

    def atender() -> None:
        conexion, _ = escucha.accept()
        with conexion:
            conexion.recv(16)
            conexion.sendall(b"+PONG\r\n")

    threading.Thread(target=atender, daemon=True).start()
    yield f"127.0.0.1:{escucha.getsockname()[1]}"
    escucha.close()


def test_sonda_redis(servidor_pong: str) -> None:
    assert redis_sano(servidor_pong)
    assert not redis_sano("127.0.0.1:1")
    assert not tcp_sano("sin-puerto")
