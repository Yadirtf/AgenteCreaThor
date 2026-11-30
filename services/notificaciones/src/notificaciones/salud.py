"""Servidor HTTP mínimo con /health para el healthcheck de Docker y el panel.

Además del «ok», informa el canal de avisos y si Telegram está bien configurado,
para diagnosticar desde el panel por qué no llegan los mensajes.
"""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ESTADO: dict[str, str] = {"estado": "ok"}


class _Salud(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        codigo = 200 if self.path == "/health" else 404
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        cuerpo = json.dumps(ESTADO, ensure_ascii=False) if codigo == 200 else "{}"
        self.wfile.write(cuerpo.encode())

    def log_message(self, *_: object) -> None:  # silencia el log por petición
        return


def informar(**datos: str) -> None:
    ESTADO.update(datos)


def iniciar(puerto: int) -> None:
    servidor = ThreadingHTTPServer(("0.0.0.0", puerto), _Salud)  # noqa: S104
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
