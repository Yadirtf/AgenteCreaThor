"""Servidor HTTP mínimo con /health para el healthcheck de Docker y el panel.

Además del «ok», informa el canal de avisos y si Telegram está bien configurado,
para diagnosticar desde el panel por qué no llegan los mensajes. Con un token interno
configurado, ``POST /probar-telegram`` envía un mensaje de prueba (botón del panel admin).
"""

import hmac
import json
import threading
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from comun.http_util import CABECERA_TOKEN

ESTADO: dict[str, str] = {"estado": "ok"}
Prueba = Callable[[], tuple[bool, list[str]]]
_PRUEBA: dict[str, Any] = {"token": "", "funcion": None}


class _Salud(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path == "/health":
            self._responder(200, ESTADO)
        else:
            self._responder(404, {})

    def do_POST(self) -> None:
        token, funcion = _PRUEBA["token"], _PRUEBA["funcion"]
        if self.path != "/probar-telegram" or not token or funcion is None:
            self._responder(404, {})
            return
        recibido = self.headers.get(CABECERA_TOKEN, "")
        if not hmac.compare_digest(recibido.encode(), str(token).encode()):
            self._responder(401, {"detail": "Token inválido"})
            return
        exito, lineas = funcion()
        self._responder(200, {"exito": exito, "lineas": lineas})

    def _responder(self, codigo: int, cuerpo: dict[str, Any]) -> None:
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(cuerpo, ensure_ascii=False).encode())

    def log_message(self, *_: object) -> None:  # silencia el log por petición
        return


def informar(**datos: str) -> None:
    ESTADO.update(datos)


def habilitar_prueba(token: str, funcion: Prueba) -> None:
    """Activa POST /probar-telegram (solo con token: nunca queda abierto sin él)."""
    _PRUEBA.update(token=token, funcion=funcion)


def crear_servidor(puerto: int) -> ThreadingHTTPServer:
    return ThreadingHTTPServer(("0.0.0.0", puerto), _Salud)  # noqa: S104


def iniciar(puerto: int) -> None:
    servidor = crear_servidor(puerto)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
