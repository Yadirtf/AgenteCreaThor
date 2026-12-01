"""Rutas /api/admin: sesión, vista en vivo y acciones (todas exigen sesión)."""

from collections.abc import Callable
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response, status
from pydantic import BaseModel, Field

from gateway.admin.autenticacion import COOKIE, Autenticador
from gateway.admin.panel import ErrorAccion, PanelAdmin

Servicio = Annotated[str, Path(pattern=r"^[a-z][a-z-]{1,30}$")]
CitaId = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-]{1,40}$")]


class Credenciales(BaseModel):
    usuario: str = Field(max_length=64)
    clave: str = Field(max_length=256)


class Escala(BaseModel):
    replicas: int = Field(ge=1, le=10)


def crear_rutas(panel: PanelAdmin, auth: Autenticador) -> APIRouter:
    rutas = APIRouter(prefix="/api/admin")
    Usuario = Annotated[str, Depends(auth.usuario_de)]  # noqa: N806 (alias de tipo)

    @rutas.post("/sesion")
    def entrar(credenciales: Credenciales, request: Request, response: Response) -> dict[str, str]:
        ip = request.client.host if request.client else "?"
        valor = auth.iniciar_sesion(credenciales.usuario, credenciales.clave, ip)
        response.set_cookie(
            COOKIE, valor, max_age=auth.duracion_s, httponly=True, samesite="strict",
            secure=request.url.scheme == "https", path="/api/admin",
        )  # fmt: skip
        return {"usuario": credenciales.usuario}

    @rutas.delete("/sesion")
    def salir(response: Response) -> dict[str, str]:
        response.delete_cookie(COOKIE, path="/api/admin")
        return {"estado": "sesión cerrada"}

    @rutas.get("/sesion")
    def quien(usuario: Usuario) -> dict[str, str]:
        return {"usuario": usuario}

    @rutas.get("/vista")
    def vista(_: Usuario) -> dict[str, Any]:
        return panel.vista()

    @rutas.get("/leads")
    def leads(_: Usuario) -> list[dict[str, Any]]:
        return _o_502(panel.leads)

    @rutas.get("/citas")
    def citas(_: Usuario) -> list[dict[str, Any]]:
        return _o_502(panel.citas)

    @rutas.delete("/citas/{cita_id}")
    def cancelar(cita_id: CitaId, usuario: Usuario) -> dict[str, Any]:
        return _o_400(lambda: panel.cancelar_cita(usuario, cita_id))

    @rutas.get("/bitacora")
    def bitacora(_: Usuario) -> list[dict[str, Any]]:
        return panel.auditoria.recientes()

    @rutas.post("/telegram/prueba")
    def probar_telegram(usuario: Usuario) -> dict[str, Any]:
        return _o_400(lambda: panel.probar_telegram(usuario))

    @rutas.post("/servicios/{servicio}/{accion}")
    def accion(servicio: Servicio, accion: Servicio, usuario: Usuario) -> dict[str, Any]:
        return _o_400(lambda: panel.accion(usuario, servicio, accion))

    @rutas.put("/servicios/{servicio}/replicas")
    def escalar(servicio: Servicio, cuerpo: Escala, usuario: Usuario) -> dict[str, Any]:
        return _o_400(lambda: panel.escalar(usuario, servicio, cuerpo.replicas))

    return rutas


def _o_400[T](funcion: Callable[[], T]) -> T:
    try:
        return funcion()
    except ErrorAccion as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(error)) from error


def _o_502[T](funcion: Callable[[], T]) -> T:
    try:
        return funcion()
    except ErrorAccion as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
