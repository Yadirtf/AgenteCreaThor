"""Calificación del cliente (lead) con reglas_calificacion.yaml."""

from typing import Any

from creathor_consola.cotizador import traza
from creathor_consola.rutas import REGLAS_CALIFICACION
from motor_inferencia import MotorInferencia, cargar_reglas


def motor_calificacion() -> MotorInferencia:
    return MotorInferencia(cargar_reglas(REGLAS_CALIFICACION))


def calificar(motor: MotorInferencia, hechos: dict[str, Any]) -> dict[str, Any]:
    resultado = motor.inferir(hechos)
    h = resultado.hechos
    return {
        "puntaje": min(int(h.get("puntaje", 0)), 100),
        "calificado": bool(h.get("calificado", False)),
        "prioridad": str(h.get("prioridad", "normal")),
        "hechos_iniciales": hechos,
        "traza": traza(resultado),
    }
