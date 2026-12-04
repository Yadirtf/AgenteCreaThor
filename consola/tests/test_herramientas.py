from datetime import datetime
from pathlib import Path

import pytest

from creathor_consola.agenda import ZONA, Agenda
from creathor_consola.cotizador import Requisitos


@pytest.fixture
def herramientas(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):  # type: ignore[no-untyped-def]
    monkeypatch.setenv("CREATHOR_DATOS", str(tmp_path))
    from creathor_consola.herramientas import Herramientas

    return Herramientas()


def test_solo_servicios_disponibles(herramientas) -> None:  # type: ignore[no-untyped-def]
    ids = [s["id"] for s in herramientas.listar_servicios()["servicios"]]
    assert ids == ["app-android", "desarrollo-medida"]


def test_cotizacion_usa_reglas_y_guarda_archivo(herramientas) -> None:  # type: ignore[no-untyped-def]
    r = herramientas.cotizar("app-android", "Ana", Requisitos(usuarios=150, pagos=True))
    assert r["ok"] and r["recargo_pct"] == 35
    assert [p["regla"] for p in r["traza"]] == ["P01", "P02"]
    assert r["precio_min_cop"] == 5_400_000
    assert Path(r["archivo"]).exists()


def test_encadenamiento_hacia_adelante(herramientas) -> None:  # type: ignore[no-untyped-def]
    req = Requisitos(usuarios=600, integraciones=3, pagos=True, urgencia="alta")
    r = herramientas.cotizar("app-android", "Ana", req)
    reglas = [p["regla"] for p in r["traza"]]
    assert {"P20", "P21", "P22"} <= set(reglas)
    assert r["requiere_revision_humana"] is True


def test_servicio_desconocido(herramientas) -> None:  # type: ignore[no-untyped-def]
    assert herramientas.cotizar("nada", "Ana", Requisitos())["ok"] is False


def test_calificacion(herramientas) -> None:  # type: ignore[no-untyped-def]
    r = herramientas.calificar_cliente(5_000_000, "alta", es_decisor=True, cotizado=True)
    assert r["calificado"] and r["prioridad"] == "alta"


def test_agenda_no_permite_doble_cita(herramientas) -> None:  # type: ignore[no-untyped-def]
    inicio = herramientas.ver_disponibilidad()["libres"][0]
    assert herramientas.agendar_reunion(inicio, "Ana", "3001234567", "App")["ok"] is True
    assert herramientas.agendar_reunion(inicio, "Luis", "3009999999", "App")["ok"] is False
    assert len(herramientas.ver_citas()["citas"]) == 1


def test_horario_laboral(tmp_path: Path) -> None:
    lunes = datetime(2030, 1, 7, 6, tzinfo=ZONA)
    assert Agenda(tmp_path / "a.db").libres(ahora=lunes)[0].startswith("2030-01-07T08:00")
