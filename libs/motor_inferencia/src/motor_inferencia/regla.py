"""Regla de producción SI <condiciones> ENTONCES <acciones>."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from motor_inferencia.acciones import Accion
from motor_inferencia.condiciones import Condicion


@dataclass(frozen=True, slots=True)
class Regla:
    id: str
    explicacion: str
    condiciones: tuple[Condicion, ...]
    acciones: tuple[Accion, ...]
    prioridad: int = 0

    def es_aplicable(self, hechos: Mapping[str, Any]) -> bool:
        """Todas las condiciones deben cumplirse (conjunción)."""
        return all(c.se_cumple(hechos) for c in self.condiciones)
