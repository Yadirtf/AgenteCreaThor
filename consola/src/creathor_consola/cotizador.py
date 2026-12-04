"""Cotización con el motor de inferencia y reglas_precio.yaml (mismo cálculo que ms-cotizador)."""

from dataclasses import dataclass
from typing import Any

from creathor_consola.catalogo import Servicio
from creathor_consola.rutas import REGLAS_PRECIO
from motor_inferencia import MotorInferencia, ResultadoInferencia, cargar_reglas

MARGEN_BASE_PCT = 20
REDONDEO_COP = 10_000


@dataclass(frozen=True, slots=True)
class Requisitos:
    usuarios: int = 0
    integraciones: int = 0
    sedes: int = 1
    idiomas: int = 1
    pagos: bool = False
    diseno_personalizado: bool = False
    mantenimiento: bool = False
    urgencia: str = "normal"

    def a_hechos(self) -> dict[str, Any]:
        urgencia = (
            "alta" if self.urgencia.strip().lower() in {"alta", "urgente", "si", "sí"} else "normal"
        )
        return {
            "usuarios": max(self.usuarios, 0),
            "integraciones": max(self.integraciones, 0),
            "sedes": max(self.sedes, 1),
            "idiomas": max(self.idiomas, 1),
            "pagos": self.pagos,
            "diseno_personalizado": self.diseno_personalizado,
            "mantenimiento": self.mantenimiento,
            "urgencia": urgencia,
        }


def motor_precios() -> MotorInferencia:
    return MotorInferencia(cargar_reglas(REGLAS_PRECIO))


def cotizar(motor: MotorInferencia, servicio: Servicio, req: Requisitos) -> dict[str, Any]:
    hechos = {"servicio_id": servicio.id, "categoria": servicio.categoria, **req.a_hechos()}
    resultado = motor.inferir(hechos)
    h = resultado.hechos
    precio = servicio.precio_base_cop * (100 + h.get("recargo_pct", 0)) / 100
    margen = MARGEN_BASE_PCT + h.get("margen_extra_pct", 0)
    return {
        "servicio_id": servicio.id,
        "servicio": servicio.nombre,
        "precio_base_cop": servicio.precio_base_cop,
        "recargo_pct": h.get("recargo_pct", 0),
        "precio_min_cop": _redondear(precio),
        "precio_max_cop": _redondear(precio * (100 + margen) / 100),
        "semanas": servicio.semanas_estimadas + h.get("semanas_extra", 0),
        "complejidad": h.get("complejidad", "normal"),
        "requiere_revision_humana": bool(h.get("requiere_revision_humana", False)),
        "advertencias": list(h.get("advertencias", [])),
        "hechos_iniciales": hechos,
        "traza": traza(resultado),
    }


def traza(resultado: ResultadoInferencia) -> list[dict[str, Any]]:
    """Módulo de explicación: cada regla disparada, en qué ciclo y qué cambió."""
    return [
        {
            "ciclo": p.ciclo,
            "regla": p.regla_id,
            "explicacion": p.explicacion,
            "si": list(p.condiciones),
            "entonces": list(p.acciones),
        }
        for p in resultado.traza
    ]


def _redondear(valor: float) -> int:
    return int(round(valor / REDONDEO_COP) * REDONDEO_COP)
