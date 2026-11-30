"""Condiciones (parte SI de una regla) y sus operadores."""

import operator
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from enum import StrEnum
from typing import Any


class Operador(StrEnum):
    IGUAL = "=="
    DISTINTO = "!="
    MAYOR = ">"
    MAYOR_IGUAL = ">="
    MENOR = "<"
    MENOR_IGUAL = "<="
    EN = "en"
    CONTIENE = "contiene"
    EXISTE = "existe"
    NO_EXISTE = "no_existe"


def _contiene(coleccion: Any, elemento: Any) -> bool:
    return elemento in coleccion


def _en(elemento: Any, coleccion: Any) -> bool:
    return elemento in coleccion


_COMPARADORES: dict[Operador, Callable[[Any, Any], bool]] = {
    Operador.IGUAL: operator.eq,
    Operador.DISTINTO: operator.ne,
    Operador.MAYOR: operator.gt,
    Operador.MAYOR_IGUAL: operator.ge,
    Operador.MENOR: operator.lt,
    Operador.MENOR_IGUAL: operator.le,
    Operador.EN: _en,
    Operador.CONTIENE: _contiene,
}


@dataclass(frozen=True, slots=True)
class Condicion:
    hecho: str
    operador: Operador
    valor: Any = None

    def se_cumple(self, hechos: Mapping[str, Any]) -> bool:
        if self.operador is Operador.EXISTE:
            return self.hecho in hechos
        if self.operador is Operador.NO_EXISTE:
            return self.hecho not in hechos
        if self.hecho not in hechos:
            return False
        try:
            return bool(_COMPARADORES[self.operador](hechos[self.hecho], self.valor))
        except TypeError:
            # Tipos incomparables (p. ej. texto > número): la condición no se cumple.
            return False

    def describir(self) -> str:
        if self.operador in (Operador.EXISTE, Operador.NO_EXISTE):
            return f"{self.hecho} {self.operador.value}"
        return f"{self.hecho} {self.operador.value} {self.valor!r}"
