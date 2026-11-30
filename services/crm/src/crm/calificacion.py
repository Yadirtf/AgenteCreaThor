"""Califica un lead con la base de conocimiento de reglas_calificacion.yaml."""

from pathlib import Path

from crm.dominio import Lead
from motor_inferencia import MotorInferencia, cargar_reglas

RUTA_REGLAS = Path(__file__).parent / "conocimiento" / "reglas_calificacion.yaml"


class Calificador:
    def __init__(self, motor: MotorInferencia) -> None:
        self._motor = motor

    @classmethod
    def desde_archivo(cls, ruta: Path = RUTA_REGLAS) -> "Calificador":
        return cls(MotorInferencia(cargar_reglas(ruta)))

    def calificar(self, lead: Lead) -> Lead:
        resultado = self._motor.inferir(lead.hechos())
        h = resultado.hechos
        return lead.con(
            puntaje=min(int(h.get("puntaje", 0)), 100),
            calificado=bool(h.get("calificado", False)),
            prioridad=str(h.get("prioridad", "normal")),
            explicacion=tuple(resultado.reglas_aplicadas),
        )
