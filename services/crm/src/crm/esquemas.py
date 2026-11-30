"""Esquemas HTTP (validación de entrada y forma de salida)."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from crm.dominio import Lead

Texto = Field(default="", max_length=500)


class LeadEntrada(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[A-Za-z0-9_.:-]{1,64}$")
    nombre: str = Field(min_length=1, max_length=120)
    canal: Literal["web", "whatsapp", "consola"] = "web"
    telefono: str = Field(default="", max_length=30)
    negocio: str = Texto
    necesidad: str = Texto
    presupuesto_cop: int = Field(default=0, ge=0, le=10_000_000_000)
    urgencia: Literal["alta", "normal"] = "normal"
    es_decisor: bool = False
    consentimiento_datos: bool

    def a_dominio(self) -> Lead:
        return Lead(**self.model_dump())


class LeadCambios(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nombre: str | None = Field(default=None, max_length=120)
    telefono: str | None = Field(default=None, max_length=30)
    negocio: str | None = Field(default=None, max_length=500)
    necesidad: str | None = Field(default=None, max_length=500)
    presupuesto_cop: int | None = Field(default=None, ge=0, le=10_000_000_000)
    urgencia: Literal["alta", "normal"] | None = None
    es_decisor: bool | None = None

    def cambios(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)


class Escalamiento(BaseModel):
    motivo: str = Field(min_length=1, max_length=300)


class LeadSalida(BaseModel):
    id: str
    nombre: str
    canal: str
    telefono: str
    negocio: str
    necesidad: str
    presupuesto_cop: int
    urgencia: str
    etapa: str
    puntaje: int
    calificado: bool
    prioridad: str
    explicacion: list[str]
    ultima_cotizacion: dict[str, Any]

    @classmethod
    def desde(cls, lead: Lead) -> "LeadSalida":
        return cls(
            **{k: getattr(lead, k) for k in cls.model_fields if k not in {"etapa", "explicacion"}},
            etapa=lead.etapa.value,
            explicacion=list(lead.explicacion),
        )
