"""Aplica la base de conocimiento y convierte las conclusiones en un rango de precio."""

from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from cotizador.dominio import InfoServicio
from cotizador.requisitos import a_hechos
from motor_inferencia import MotorInferencia, ResultadoInferencia, cargar_reglas

RUTA_REGLAS = Path(__file__).parent / "conocimiento" / "reglas_precio.yaml"
MARGEN_BASE_PCT = 20
REDONDEO_COP = 10_000


@dataclass(frozen=True, slots=True)
class Estimacion:
    precio_min_cop: int
    precio_max_cop: int
    semanas: int
    reglas_aplicadas: tuple[str, ...]
    advertencias: tuple[str, ...]
    requiere_revision_humana: bool


class Calculadora:
    def __init__(self, motor: MotorInferencia) -> None:
        self._motor = motor

    @classmethod
    def desde_archivo(cls, ruta: Path = RUTA_REGLAS) -> "Calculadora":
        return cls(MotorInferencia(cargar_reglas(ruta)))

    def estimar(self, servicio: InfoServicio, requisitos: Mapping[str, str]) -> Estimacion:
        hechos = {
            "servicio_id": servicio.id,
            "categoria": servicio.categoria,
            **a_hechos(requisitos),
        }
        resultado = self._motor.inferir(hechos)
        return _a_estimacion(servicio, resultado)


def _a_estimacion(servicio: InfoServicio, resultado: ResultadoInferencia) -> Estimacion:
    h = resultado.hechos
    precio = servicio.precio_base_cop * (100 + h.get("recargo_pct", 0)) / 100
    margen = MARGEN_BASE_PCT + h.get("margen_extra_pct", 0)
    return Estimacion(
        precio_min_cop=_redondear(precio),
        precio_max_cop=_redondear(precio * (100 + margen) / 100),
        semanas=servicio.semanas_estimadas + h.get("semanas_extra", 0),
        reglas_aplicadas=tuple(resultado.reglas_aplicadas),
        advertencias=tuple(h.get("advertencias", [])),
        requiere_revision_humana=bool(h.get("requiere_revision_humana", False)),
    )


def _redondear(valor: float) -> int:
    return int(round(valor / REDONDEO_COP) * REDONDEO_COP)
