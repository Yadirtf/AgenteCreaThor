"""Logs estructurados en JSON con el nombre del servicio y el correlation_id."""

import json
import logging
import sys
from datetime import UTC, datetime

from comun import correlacion


class _FormatoJson(logging.Formatter):
    def __init__(self, servicio: str) -> None:
        super().__init__()
        self._servicio = servicio

    def format(self, registro: logging.LogRecord) -> str:
        datos = {
            "ts": datetime.now(UTC).isoformat(timespec="milliseconds"),
            "nivel": registro.levelname,
            "servicio": self._servicio,
            "correlation_id": correlacion.obtener(),
            "msg": registro.getMessage(),
        }
        extra = getattr(registro, "datos", None)
        if isinstance(extra, dict):
            datos.update(extra)
        if registro.exc_info:
            datos["error"] = self.formatException(registro.exc_info)
        return json.dumps(datos, ensure_ascii=False, default=str)


def configurar(servicio: str, nivel: str = "INFO") -> None:
    manejador = logging.StreamHandler(sys.stdout)
    manejador.setFormatter(_FormatoJson(servicio))
    raiz = logging.getLogger()
    raiz.handlers[:] = [manejador]
    raiz.setLevel(nivel)
