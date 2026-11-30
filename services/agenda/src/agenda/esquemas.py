"""Esquemas HTTP de la agenda."""

from datetime import datetime

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from agenda.dominio import ZONA, Cita, Modalidad


class CitaEntrada(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lead_id: str = Field(pattern=r"^[A-Za-z0-9_.:-]{1,64}$")
    inicio: AwareDatetime
    modalidad: Modalidad = Modalidad.VIDEOLLAMADA
    notas: str = Field(default="", max_length=500)


class CitaSalida(BaseModel):
    id: str
    lead_id: str
    inicio: datetime
    modalidad: Modalidad
    estado: str
    notas: str

    @classmethod
    def desde(cls, c: Cita) -> "CitaSalida":
        return cls(
            id=c.id,
            lead_id=c.lead_id,
            inicio=c.inicio.astimezone(ZONA),
            modalidad=c.modalidad,
            estado=c.estado.value,
            notas=c.notas,
        )


class Espacio(BaseModel):
    inicio: datetime
    etiqueta: str


DIAS = ("lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo")


def etiqueta(inicio: datetime) -> str:
    local = inicio.astimezone(ZONA)
    hora = local.strftime("%I:%M %p").lstrip("0").replace("AM", "a. m.").replace("PM", "p. m.")
    return f"{DIAS[local.weekday()]} {local.day}/{local.month} · {hora}"
