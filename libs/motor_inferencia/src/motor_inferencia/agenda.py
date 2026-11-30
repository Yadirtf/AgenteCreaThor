"""Agenda: conjunto conflicto y estrategia de resolución de conflictos."""

from collections.abc import Mapping, Sequence
from typing import Any

from motor_inferencia.regla import Regla


def conjunto_conflicto(
    reglas: Sequence[Regla], hechos: Mapping[str, Any], disparadas: set[str]
) -> list[Regla]:
    """Reglas aplicables que aún no se han disparado (refracción)."""
    return [r for r in reglas if r.id not in disparadas and r.es_aplicable(hechos)]


def seleccionar(candidatas: Sequence[Regla]) -> Regla:
    """Mayor prioridad primero; a igual prioridad, el orden en la base de conocimiento.

    ``max`` devuelve el primer máximo, lo que garantiza un resultado determinista.
    """
    return max(candidatas, key=lambda r: r.prioridad)
