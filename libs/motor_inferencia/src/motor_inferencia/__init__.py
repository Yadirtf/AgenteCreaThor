"""Motor de inferencia de AgenteCreaThor.

Componentes clásicos de un sistema experto:

- Base de conocimiento: reglas cargadas desde YAML (:mod:`cargador`).
- Memoria de trabajo: hechos (:mod:`hechos`).
- Motor de inferencia: encadenamiento hacia adelante (:mod:`motor`).
- Módulo de explicación: traza de reglas disparadas (:mod:`explicacion`).
"""

from motor_inferencia.acciones import Accion, TipoAccion
from motor_inferencia.cargador import cargar_reglas, cargar_reglas_desde_texto
from motor_inferencia.condiciones import Condicion, Operador
from motor_inferencia.errores import BaseConocimientoInvalida, CicloInfinito, ErrorMotor
from motor_inferencia.explicacion import PasoInferencia, ResultadoInferencia
from motor_inferencia.motor import MotorInferencia
from motor_inferencia.regla import Regla

__all__ = [
    "Accion",
    "BaseConocimientoInvalida",
    "CicloInfinito",
    "Condicion",
    "ErrorMotor",
    "MotorInferencia",
    "Operador",
    "PasoInferencia",
    "Regla",
    "ResultadoInferencia",
    "TipoAccion",
    "cargar_reglas",
    "cargar_reglas_desde_texto",
]
