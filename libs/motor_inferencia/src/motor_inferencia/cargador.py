"""Carga la base de conocimiento desde YAML y la convierte en reglas del dominio."""

from pathlib import Path

import yaml
from pydantic import ValidationError

from motor_inferencia.acciones import Accion
from motor_inferencia.condiciones import Condicion
from motor_inferencia.errores import BaseConocimientoInvalida
from motor_inferencia.esquema import BaseConocimientoYaml, ReglaYaml
from motor_inferencia.regla import Regla


def cargar_reglas_desde_texto(texto: str) -> list[Regla]:
    try:
        # safe_load: nunca construye objetos Python arbitrarios desde el YAML.
        crudo = yaml.safe_load(texto)
        base = BaseConocimientoYaml.model_validate(crudo)
    except (yaml.YAMLError, ValidationError) as error:
        raise BaseConocimientoInvalida(str(error)) from error
    return [_a_regla(r) for r in base.reglas]


def cargar_reglas(ruta: Path) -> list[Regla]:
    return cargar_reglas_desde_texto(ruta.read_text(encoding="utf-8"))


def _a_regla(r: ReglaYaml) -> Regla:
    return Regla(
        id=r.id,
        explicacion=r.explicacion,
        prioridad=r.prioridad,
        condiciones=tuple(Condicion(c.hecho, c.op, c.valor) for c in r.si),
        acciones=tuple(Accion(a.tipo, a.hecho, a.valor) for a in r.entonces),
    )
