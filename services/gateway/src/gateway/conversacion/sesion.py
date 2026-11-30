"""Estado de una conversación y almacén de sesiones en memoria con caducidad."""

import threading
import time
import uuid
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class Paso(StrEnum):
    CONSENTIMIENTO = "consentimiento"
    NOMBRE = "nombre"
    NECESIDAD = "necesidad"
    SERVICIO = "servicio"
    PAGOS = "pagos"
    USUARIOS = "usuarios"
    URGENCIA = "urgencia"
    PRESUPUESTO = "presupuesto"
    DECISOR = "decisor"
    TELEFONO = "telefono"
    COTIZADO = "cotizado"
    HORARIO = "horario"
    HORARIO_LIBRE = "horario_libre"
    FIN = "fin"


@dataclass
class Sesion:
    id: str = field(default_factory=lambda: uuid.uuid4().hex)
    paso: Paso = Paso.CONSENTIMIENTO
    datos: dict[str, Any] = field(default_factory=dict)
    opciones: dict[str, str] = field(default_factory=dict)  # etiqueta mostrada → valor
    historial: list[dict[str, Any]] = field(default_factory=list)  # solo modo LLM
    ultimo_uso: float = field(default_factory=time.monotonic)

    @property
    def lead_id(self) -> str:
        return f"W-{self.id[:10]}"


class AlmacenSesiones:
    def __init__(self, caducidad_s: float = 2 * 3600, maximo: int = 5000) -> None:
        self._sesiones: dict[str, Sesion] = {}
        self._caducidad = caducidad_s
        self._maximo = maximo
        self._candado = threading.Lock()

    def obtener_o_crear(self, sesion_id: str | None) -> Sesion:
        with self._candado:
            self._purgar()
            sesion = self._sesiones.get(sesion_id or "")
            if sesion is None:
                sesion = Sesion()
                self._sesiones[sesion.id] = sesion
            sesion.ultimo_uso = time.monotonic()
            return sesion

    def _purgar(self) -> None:
        limite = time.monotonic() - self._caducidad
        for sid in [s for s, v in self._sesiones.items() if v.ultimo_uso < limite]:
            del self._sesiones[sid]
        while len(self._sesiones) >= self._maximo:  # protección ante abuso
            self._sesiones.pop(next(iter(self._sesiones)))
