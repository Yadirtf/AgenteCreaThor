"""Traduce los requisitos libres (texto) a hechos tipados para el motor.

Solo se aceptan claves conocidas (lista blanca): un cliente no puede inyectar
hechos derivados como ``recargo_pct`` para manipular el precio.
"""

from collections.abc import Callable, Mapping
from typing import Any

_VERDADERO = {"si", "sí", "true", "1", "yes", "x"}


def _booleano(valor: str) -> bool:
    return valor.strip().lower() in _VERDADERO


def _entero(valor: str) -> int:
    numero = int(valor.strip())
    if numero < 0:
        raise ValueError("negativo")
    return numero


def _urgencia(valor: str) -> str:
    return "alta" if valor.strip().lower() in {"alta", "urgente", "si", "sí"} else "normal"


_CONVERSORES: dict[str, Callable[[str], Any]] = {
    "usuarios": _entero,
    "integraciones": _entero,
    "sedes": _entero,
    "idiomas": _entero,
    "pagos": _booleano,
    "diseno_personalizado": _booleano,
    "mantenimiento": _booleano,
    "urgencia": _urgencia,
}

REQUISITOS_SOPORTADOS = tuple(_CONVERSORES)


def a_hechos(requisitos: Mapping[str, str]) -> dict[str, Any]:
    hechos: dict[str, Any] = {}
    for clave, valor in requisitos.items():
        conversor = _CONVERSORES.get(clave.strip().lower())
        if conversor is None:
            continue
        try:
            hechos[clave.strip().lower()] = conversor(str(valor))
        except ValueError:
            continue  # valor inválido: se ignora en vez de romper la cotización
    return hechos
