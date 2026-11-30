"""Acciones (parte ENTONCES de una regla): cómo una regla modifica los hechos."""

from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from motor_inferencia.hechos import MemoriaDeTrabajo


class TipoAccion(StrEnum):
    ASIGNAR = "asignar"
    SUMAR = "sumar"
    AGREGAR = "agregar"


@dataclass(frozen=True, slots=True)
class Accion:
    tipo: TipoAccion
    hecho: str
    valor: Any

    def ejecutar(self, memoria: MemoriaDeTrabajo) -> None:
        match self.tipo:
            case TipoAccion.ASIGNAR:
                memoria.afirmar(self.hecho, self.valor)
            case TipoAccion.SUMAR:
                memoria.afirmar(self.hecho, memoria.get(self.hecho, 0) + self.valor)
            case TipoAccion.AGREGAR:
                memoria.afirmar(self.hecho, [*memoria.get(self.hecho, []), self.valor])

    def describir(self) -> str:
        simbolo = {TipoAccion.ASIGNAR: "=", TipoAccion.SUMAR: "+=", TipoAccion.AGREGAR: "<<"}
        return f"{self.hecho} {simbolo[self.tipo]} {self.valor!r}"
