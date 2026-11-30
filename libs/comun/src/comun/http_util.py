"""Utilidades para APIs FastAPI: correlation_id y autenticación entre servicios."""

import hmac
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, HTTPException, Request, Response, status

from comun import correlacion

CABECERA_TOKEN = "x-api-key"  # noqa: S105 (nombre de cabecera, no un secreto)


def instalar_correlacion(app: FastAPI) -> None:
    """Lee o crea el correlation_id de cada petición y lo devuelve en la respuesta."""

    @app.middleware("http")
    async def _correlacion(
        request: Request, siguiente: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        valor = correlacion.establecer(request.headers.get(correlacion.CABECERA))
        respuesta = await siguiente(request)
        respuesta.headers[correlacion.CABECERA] = valor
        return respuesta


def exigir_token(token_esperado: str) -> Callable[[Request], None]:
    """Dependencia que valida el token interno. Si no hay token configurado, no exige nada
    (modo desarrollo). La comparación es en tiempo constante para evitar ataques de tiempo."""

    def _validar(request: Request) -> None:
        if not token_esperado:
            return
        recibido = request.headers.get(CABECERA_TOKEN, "")
        if not hmac.compare_digest(recibido.encode(), token_esperado.encode()):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido")

    return _validar
