"""Módulo de explicación: registro de por qué se llegó a cada conclusión."""

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True, slots=True)
class PasoInferencia:
    ciclo: int
    regla_id: str
    explicacion: str
    condiciones: tuple[str, ...]
    acciones: tuple[str, ...]

    def resumen(self) -> str:
        return f"{self.regla_id}: {self.explicacion}"


@dataclass(frozen=True, slots=True)
class ResultadoInferencia:
    hechos: dict[str, Any]
    traza: tuple[PasoInferencia, ...] = field(default_factory=tuple)

    @property
    def reglas_aplicadas(self) -> list[str]:
        """Lista legible para el cliente: «R07: +20 % por pasarela de pagos»."""
        return [paso.resumen() for paso in self.traza]

    def por_que(self, hecho: str) -> list[PasoInferencia]:
        """Pasos que modificaron un hecho concreto (pregunta «¿por qué?»)."""
        prefijo = f"{hecho} "
        return [p for p in self.traza if any(a.startswith(prefijo) for a in p.acciones)]
