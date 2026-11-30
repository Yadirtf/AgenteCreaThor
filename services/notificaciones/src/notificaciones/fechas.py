"""Fechas legibles en español y en hora de Colombia (sin depender del locale del sistema)."""

from datetime import UTC, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

_MESES = (
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
)  # fmt: skip


def _zona_colombia() -> timezone | ZoneInfo:
    try:
        return ZoneInfo("America/Bogota")
    except ZoneInfoNotFoundError:  # sin tzdata: Colombia es UTC-5 fijo (sin horario de verano)
        return timezone(timedelta(hours=-5), "COT")


BOGOTA = _zona_colombia()


def a_colombia(momento: datetime) -> datetime:
    """Convierte a hora de Colombia; una fecha sin zona se asume en UTC."""
    if momento.tzinfo is None:
        momento = momento.replace(tzinfo=UTC)
    return momento.astimezone(BOGOTA)


def fecha_larga(momento: datetime) -> str:
    """Ej.: «30 de noviembre de 2026»."""
    m = a_colombia(momento)
    return f"{m.day} de {_MESES[m.month - 1]} de {m.year}"


def hora_corta(momento: datetime) -> str:
    """Ej.: «5:48 p. m.» (formato de 12 horas usado en Colombia)."""
    m = a_colombia(momento)
    sufijo = "a. m." if m.hour < 12 else "p. m."
    return f"{(m.hour % 12) or 12}:{m.minute:02d} {sufijo}"


def fecha_y_hora(momento: datetime) -> str:
    """Ej.: «30 de noviembre de 2026, 5:48 p. m. (hora de Colombia)»."""
    return f"{fecha_larga(momento)}, {hora_corta(momento)} (hora de Colombia)"
