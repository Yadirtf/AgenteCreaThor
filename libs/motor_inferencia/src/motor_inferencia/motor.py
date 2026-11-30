"""Motor de inferencia con encadenamiento hacia adelante (ciclo reconocer-actuar)."""

from collections.abc import Mapping, Sequence
from typing import Any

from motor_inferencia.agenda import conjunto_conflicto, seleccionar
from motor_inferencia.errores import CicloInfinito
from motor_inferencia.explicacion import PasoInferencia, ResultadoInferencia
from motor_inferencia.hechos import MemoriaDeTrabajo
from motor_inferencia.regla import Regla

MAX_CICLOS_POR_DEFECTO = 1000


class MotorInferencia:
    """Aplica reglas sobre hechos hasta que ninguna regla nueva es aplicable.

    1. Reconocer: calcula el conjunto conflicto con los hechos actuales.
    2. Resolver: elige una regla (prioridad, luego orden).
    3. Actuar: ejecuta sus acciones; los hechos nuevos pueden activar otras reglas.

    Cada regla se dispara como máximo una vez por inferencia (refracción),
    lo que garantiza terminación con un número finito de reglas.
    """

    def __init__(self, reglas: Sequence[Regla], max_ciclos: int = MAX_CICLOS_POR_DEFECTO) -> None:
        self._reglas = tuple(reglas)
        self._max_ciclos = max_ciclos

    @property
    def reglas(self) -> tuple[Regla, ...]:
        return self._reglas

    def inferir(self, hechos_iniciales: Mapping[str, Any]) -> ResultadoInferencia:
        memoria = MemoriaDeTrabajo(hechos_iniciales)
        disparadas: set[str] = set()
        traza: list[PasoInferencia] = []

        for ciclo in range(1, self._max_ciclos + 1):
            candidatas = conjunto_conflicto(self._reglas, memoria, disparadas)
            if not candidatas:
                return ResultadoInferencia(memoria.instantanea(), tuple(traza))
            regla = seleccionar(candidatas)
            for accion in regla.acciones:
                accion.ejecutar(memoria)
            disparadas.add(regla.id)
            traza.append(_registrar(ciclo, regla))

        raise CicloInfinito(f"Se superaron {self._max_ciclos} ciclos de inferencia")


def _registrar(ciclo: int, regla: Regla) -> PasoInferencia:
    return PasoInferencia(
        ciclo=ciclo,
        regla_id=regla.id,
        explicacion=regla.explicacion,
        condiciones=tuple(c.describir() for c in regla.condiciones),
        acciones=tuple(a.describir() for a in regla.acciones),
    )
