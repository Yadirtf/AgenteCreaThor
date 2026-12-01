"""API REST del operador. Solo accesible en la red interna y con token."""

from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, HTTPException, status
from pydantic import BaseModel, Field

from comun.http_util import exigir_token, instalar_correlacion
from operador.autocuracion import Autocurador
from operador.casos_uso import Operador
from operador.docker_api import ErrorDocker
from operador.politica import AccionNoPermitida, ServicioNoEncontrado


class Escala(BaseModel):
    replicas: int = Field(ge=1, le=10)


def crear_app(operador: Operador, token: str, autocurador: Autocurador | None = None) -> FastAPI:
    if not token:
        raise ValueError("El operador exige OPERADOR_TOKEN_INTERNO")  # nunca abierto
    app = FastAPI(title="ms-operador", version="0.1.0")
    instalar_correlacion(app)
    rutas = APIRouter(prefix="/servicios", dependencies=[Depends(exigir_token(token))])

    @app.get("/health")
    def salud() -> dict[str, str]:
        return {"estado": "ok"}

    @rutas.get("")
    def listar() -> dict[str, Any]:
        return _traducir(operador.servicios)

    @rutas.post("/{servicio}/{accion}")
    def ejecutar(servicio: str, accion: str) -> dict[str, Any]:
        return {"contenedores": _traducir(lambda: operador.ejecutar(servicio, accion))}

    @rutas.put("/{servicio}/replicas")
    def escalar(servicio: str, cuerpo: Escala) -> dict[str, Any]:
        return {"contenedores": _traducir(lambda: operador.escalar(servicio, cuerpo.replicas))}

    @app.get("/autocuracion", dependencies=[Depends(exigir_token(token))])
    def autocuracion() -> dict[str, Any]:
        if autocurador is None:
            return {"activa": False, "historial": []}
        return {"activa": True, "historial": autocurador.historial()}

    app.include_router(rutas)
    return app


def _traducir[T](funcion: Callable[[], T]) -> T:
    try:
        return funcion()
    except AccionNoPermitida as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(error)) from error
    except ServicioNoEncontrado as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Sin contenedores: {error}") from error
    except ErrorDocker as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
