"""Genera los espacios libres del ingeniero.

Horario: lunes a viernes 8-11 y 14-17; sábados 9-11 (hora de Bogotá), citas de 1 hora.
"""

from collections.abc import Iterable
from datetime import date, datetime, time, timedelta

from agenda.dominio import ZONA

HORAS_POR_DIA: dict[int, tuple[int, ...]] = {
    **{d: (8, 9, 10, 14, 15, 16) for d in range(5)},  # lunes (0) a viernes (4)
    5: (9, 10),  # sábado
}
ANTICIPACION_MINIMA = timedelta(hours=2)


def es_horario_laboral(inicio: datetime) -> bool:
    local = inicio.astimezone(ZONA)
    return (
        local.minute == 0
        and local.second == 0
        and local.hour in HORAS_POR_DIA.get(local.weekday(), ())
    )


def espacios_libres(
    ahora: datetime, dias: int, ocupados: Iterable[datetime], maximo: int = 50
) -> list[datetime]:
    tomados = {o.astimezone(ZONA) for o in ocupados}
    limite = ahora + ANTICIPACION_MINIMA
    libres: list[datetime] = []
    for i in range(dias):
        dia: date = (ahora.astimezone(ZONA) + timedelta(days=i)).date()
        for hora in HORAS_POR_DIA.get(dia.weekday(), ()):
            inicio = datetime.combine(dia, time(hora), tzinfo=ZONA)
            if inicio >= limite and inicio not in tomados:
                libres.append(inicio)
                if len(libres) >= maximo:
                    return libres
    return libres
