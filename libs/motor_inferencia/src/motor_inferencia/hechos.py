"""Memoria de trabajo: el conjunto de hechos conocidos durante una inferencia."""

from collections.abc import Iterator, Mapping
from typing import Any

Valor = Any


class MemoriaDeTrabajo(Mapping[str, Valor]):
    """Hechos indexados por nombre.

    Es mutable solo a través de :meth:`afirmar`, para que cada cambio
    pase por un único punto y pueda registrarse en la traza.
    """

    def __init__(self, iniciales: Mapping[str, Valor] | None = None) -> None:
        self._hechos: dict[str, Valor] = dict(iniciales or {})

    def afirmar(self, nombre: str, valor: Valor) -> None:
        self._hechos[nombre] = valor

    def instantanea(self) -> dict[str, Valor]:
        """Copia inmutable para exponer el resultado sin filtrar el estado interno."""
        return dict(self._hechos)

    def __getitem__(self, nombre: str) -> Valor:
        return self._hechos[nombre]

    def __iter__(self) -> Iterator[str]:
        return iter(self._hechos)

    def __len__(self) -> int:
        return len(self._hechos)
