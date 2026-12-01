"""API del gateway: chat web, panel de estado, MCP y archivos estáticos."""

import contextlib
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from comun.http_util import instalar_correlacion
from gateway.admin.autenticacion import CABECERA_CSRF, Autenticador
from gateway.admin.panel import PanelAdmin
from gateway.admin.rutas import crear_rutas
from gateway.agente_llm.enrutador import Enrutador
from gateway.conversacion.sesion import AlmacenSesiones
from gateway.estado_sistema import EstadoSistema
from gateway.herramientas import Herramientas
from gateway.limitador import Limitador
from gateway.mcp_servidor import crear_mcp

WEB = Path(__file__).parent / "web"


class MensajeChat(BaseModel):
    sesion_id: str | None = Field(default=None, max_length=64)
    texto: str = Field(default="", max_length=1000)
    canal: Literal["web", "whatsapp"] = "web"
    telefono: str = Field(default="", max_length=30, pattern=r"^\+?[0-9]{0,20}$")


class RespuestaChat(BaseModel):
    sesion_id: str
    mensajes: list[str]
    opciones: list[str]


def crear_app(
    herramientas: Herramientas,
    chat: Enrutador,
    estado: EstadoSistema,
    origenes: list[str],
    limitador: Limitador | None = None,
    admin: tuple[PanelAdmin, Autenticador] | None = None,
) -> FastAPI:
    sesiones = AlmacenSesiones()
    limitador = limitador or Limitador()
    mcp = crear_mcp(herramientas)
    mcp_app = mcp.streamable_http_app()

    @contextlib.asynccontextmanager
    async def ciclo_de_vida(_: FastAPI) -> AsyncIterator[None]:
        async with mcp.session_manager.run():
            yield

    app = FastAPI(title="gateway", version="0.1.0", lifespan=ciclo_de_vida)
    instalar_correlacion(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origenes,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["content-type", CABECERA_CSRF],
    )

    @app.middleware("http")
    async def _sin_cache_admin(request: Request, siguiente: Any) -> Response:
        respuesta: Response = await siguiente(request)
        if request.url.path.startswith("/api/admin"):
            respuesta.headers["Cache-Control"] = "no-store"  # datos de clientes: no cachear
        return respuesta

    @app.get("/health")
    def salud() -> dict[str, str]:
        return {"estado": "ok", "chat": chat.modo}

    @app.post("/api/chat")
    def conversar(mensaje: MensajeChat) -> RespuestaChat:
        sesion = sesiones.obtener_o_crear(mensaje.sesion_id)
        sesion.datos.setdefault("canal", mensaje.canal)
        if mensaje.telefono:
            sesion.datos.setdefault("telefono", mensaje.telefono)
        limitador.verificar(sesion.id)
        respuesta = chat.responder(sesion, mensaje.texto)
        return RespuestaChat(
            sesion_id=sesion.id, mensajes=respuesta.mensajes, opciones=respuesta.opciones
        )

    @app.get("/api/estado")
    def estado_sistema() -> dict[str, Any]:
        return estado.consultar()

    if admin is not None:
        app.include_router(crear_rutas(*admin))

    app.mount("/mcp", mcp_app)
    app.mount("/", StaticFiles(directory=WEB, html=True), name="web")
    return app
