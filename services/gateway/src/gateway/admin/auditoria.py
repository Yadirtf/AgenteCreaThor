"""Bitácora en memoria de las acciones hechas desde el panel (quién, qué, cuándo, resultado)."""

import logging
import threading
from collections import deque
from datetime import UTC, datetime
from typing import Any

log = logging.getLogger("gateway.admin")


class Auditoria:
    def __init__(self, maximo: int = 100) -> None:
        self._registros: deque[dict[str, Any]] = deque(maxlen=maximo)
        self._candado = threading.Lock()

    def registrar(self, usuario: str, accion: str, resultado: str, exito: bool) -> None:
        registro = {
            "fecha": datetime.now(UTC).isoformat(timespec="seconds"),
            "usuario": usuario,
            "accion": accion,
            "resultado": resultado,
            "exito": exito,
        }
        with self._candado:
            self._registros.appendleft(registro)
        log.info("admin: %s", accion, extra={"datos": registro})

    def recientes(self) -> list[dict[str, Any]]:
        with self._candado:
            return list(self._registros)
