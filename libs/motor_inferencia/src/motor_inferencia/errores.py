"""Errores propios del motor de inferencia."""


class ErrorMotor(Exception):
    """Error base del motor de inferencia."""


class BaseConocimientoInvalida(ErrorMotor):
    """La base de conocimiento (reglas.yaml) no cumple el esquema esperado."""


class CicloInfinito(ErrorMotor):
    """La inferencia superó el número máximo de ciclos permitido."""
