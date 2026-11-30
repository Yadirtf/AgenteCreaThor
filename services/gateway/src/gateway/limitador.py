"""Límite de mensajes por sesión (ventana deslizante) para frenar abusos y costos."""

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, status


class Limitador:
    def __init__(self, maximo: int = 30, ventana_s: float = 60) -> None:
        self._maximo = maximo
        self._ventana = ventana_s
        self._registros: defaultdict[str, deque[float]] = defaultdict(deque)
        self._candado = threading.Lock()

    def verificar(self, clave: str) -> None:
        ahora = time.monotonic()
        with self._candado:
            registro = self._registros[clave]
            while registro and registro[0] < ahora - self._ventana:
                registro.popleft()
            if len(registro) >= self._maximo:
                raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Demasiados mensajes")
            registro.append(ahora)
