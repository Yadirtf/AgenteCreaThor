from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from agenda.adaptadores.memoria import RepositorioEnMemoria
from agenda.api import crear_app
from agenda.casos_uso import Agenda
from agenda.disponibilidad import es_horario_laboral, espacios_libres
from agenda.dominio import ZONA, EstadoCita, HorarioNoDisponible, HorarioOcupado, Modalidad
from comun.eventos import ProductorEnMemoria, TipoEvento

# Lunes 30 de noviembre de 2026, 7:00 a. m. en Bogotá
LUNES_7AM = datetime(2026, 11, 30, 7, tzinfo=ZONA)
LUNES_10AM = LUNES_7AM.replace(hour=10)


def agenda() -> tuple[Agenda, ProductorEnMemoria]:
    productor = ProductorEnMemoria()
    return Agenda(RepositorioEnMemoria(), productor, reloj=lambda: LUNES_7AM), productor


def test_horario_laboral() -> None:
    assert es_horario_laboral(LUNES_10AM)
    assert not es_horario_laboral(LUNES_7AM.replace(hour=12))
    assert not es_horario_laboral(LUNES_10AM.replace(minute=30))
    assert not es_horario_laboral(LUNES_10AM + timedelta(days=6))  # domingo


def test_espacios_respetan_anticipacion_y_ocupados() -> None:
    libres = espacios_libres(LUNES_7AM, 1, [LUNES_10AM])
    assert [x.hour for x in libres] == [9, 14, 15, 16]  # 8:00 está a menos de 2 h


def test_espacios_en_utc_se_comparan_bien() -> None:
    libres = espacios_libres(LUNES_7AM, 1, [LUNES_10AM.astimezone(UTC)])
    assert LUNES_10AM not in libres


def test_agendar_publica_evento_y_ocupa_horario() -> None:
    a, productor = agenda()
    cita = a.agendar("L-1", LUNES_10AM, Modalidad.VIDEOLLAMADA)
    assert productor.publicados[0].tipo is TipoEvento.CITA_AGENDADA
    assert LUNES_10AM not in a.disponibilidad(1)
    with pytest.raises(HorarioOcupado):
        a.agendar("L-2", LUNES_10AM, Modalidad.VIDEOLLAMADA)
    a.cancelar(cita.id)
    assert a.cancelar(cita.id).estado is EstadoCita.CANCELADA  # idempotente
    assert [e.tipo for e in productor.publicados].count(TipoEvento.CITA_CANCELADA) == 1
    assert LUNES_10AM in a.disponibilidad(1)


def test_no_agenda_fuera_de_horario() -> None:
    a, _ = agenda()
    with pytest.raises(HorarioNoDisponible):
        a.agendar("L-1", LUNES_7AM.replace(hour=20), Modalidad.VIDEOLLAMADA)


def test_api() -> None:
    a, _ = agenda()
    c = TestClient(crear_app(a))
    espacios = c.get("/disponibilidad", params={"dias": 1}).json()
    assert espacios[0]["etiqueta"] == "lunes 30/11 · 9:00 a. m."
    cuerpo = {"lead_id": "L-1", "inicio": espacios[0]["inicio"]}
    assert c.post("/citas", json=cuerpo).status_code == 201
    assert c.post("/citas", json=cuerpo).status_code == 409
    assert c.post("/citas", json={**cuerpo, "inicio": "2026-11-30T10:00:00"}).status_code == 422
    assert len(c.get("/citas", params={"lead_id": "L-1"}).json()) == 1


def test_proximas_lista_citas_de_todos_los_leads_en_orden() -> None:
    a, _ = agenda()
    a.agendar("L-2", LUNES_10AM, Modalidad.VIDEOLLAMADA)
    a.agendar("L-1", LUNES_10AM.replace(hour=9), Modalidad.VIDEOLLAMADA)
    c = TestClient(crear_app(a))
    citas = c.get("/citas").json()
    assert [x["lead_id"] for x in citas] == ["L-1", "L-2"]
    assert len(c.get("/citas", params={"limite": 1}).json()) == 1
