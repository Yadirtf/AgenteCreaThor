"""Servidor HTTP mínimo con /health para el healthcheck de Docker y el panel."""

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class _Salud(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        codigo = 200 if self.path == "/health" else 404
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"estado": "ok"}' if codigo == 200 else b"{}")

    def log_message(self, *_: object) -> None:  # silencia el log por petición
        return


def iniciar(puerto: int) -> None:
    servidor = ThreadingHTTPServer(("0.0.0.0", puerto), _Salud)  # noqa: S104
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
