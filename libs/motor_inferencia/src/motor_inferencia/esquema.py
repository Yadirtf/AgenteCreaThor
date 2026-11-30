"""Esquema validado de la base de conocimiento en YAML (adquisición de conocimiento)."""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from motor_inferencia.acciones import TipoAccion
from motor_inferencia.condiciones import Operador

_ID_REGLA = r"^[A-Z]{1,4}\d{2,3}$"


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class CondicionYaml(_Estricto):
    hecho: str = Field(min_length=1)
    op: Operador
    valor: Any = None


class AccionYaml(_Estricto):
    hecho: str = Field(min_length=1)
    tipo: TipoAccion
    valor: Any


class ReglaYaml(_Estricto):
    id: str = Field(pattern=_ID_REGLA)
    explicacion: str = Field(min_length=3)
    prioridad: int = 0
    si: list[CondicionYaml] = Field(min_length=1)
    entonces: list[AccionYaml] = Field(min_length=1)


class BaseConocimientoYaml(_Estricto):
    version: int = Field(ge=1)
    reglas: list[ReglaYaml] = Field(min_length=1)

    @field_validator("reglas")
    @classmethod
    def _ids_unicos(cls, reglas: list[ReglaYaml]) -> list[ReglaYaml]:
        ids = [r.id for r in reglas]
        repetidos = sorted({i for i in ids if ids.count(i) > 1})
        if repetidos:
            raise ValueError(f"IDs de regla repetidos: {repetidos}")
        return reglas

    @model_validator(mode="after")
    def _sumas_numericas(self) -> "BaseConocimientoYaml":
        for regla in self.reglas:
            for accion in regla.entonces:
                es_numero = isinstance(accion.valor, int | float) and not isinstance(
                    accion.valor, bool
                )
                if accion.tipo is TipoAccion.SUMAR and not es_numero:
                    raise ValueError(f"{regla.id}: 'sumar' requiere un valor numérico")
        return self
