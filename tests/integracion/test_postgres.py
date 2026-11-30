"""Repositorios PostgreSQL contra una base real."""

from datetime import datetime

import pytest

from agenda.adaptadores.postgres import RepositorioPostgres as RepoAgenda
from agenda.dominio import ZONA, Cita, HorarioOcupado, Modalidad
from catalogo.adaptadores.postgres import RepositorioPostgres as RepoCatalogo
from catalogo.semilla import cargar_semilla
from cotizador.adaptadores.repositorio import RepositorioPostgres as RepoCotizaciones
from cotizador.dominio import Cotizacion
from crm.adaptadores.postgres import RepositorioPostgres as RepoCrm
from crm.dominio import Etapa, Lead

pytestmark = pytest.mark.integracion


def test_catalogo_migra_una_sola_vez_y_consulta(dsn: str) -> None:
    repo = RepoCatalogo(dsn)
    repo.migrar(cargar_semilla())
    repo.migrar(cargar_semilla())  # idempotente: no duplica la semilla
    assert len(repo.listar()) == 5
    hotel = repo.obtener("hotelos")
    assert hotel is not None and "hotel" in hotel.casos_de_uso
    assert repo.obtener("nada") is None


def test_crm_upsert_y_listado(dsn: str) -> None:
    repo = RepoCrm(dsn)
    repo.migrar()
    lead = Lead(id="L-1", nombre="Ana", consentimiento_datos=True, explicacion=("L01: x",))
    repo.guardar(lead)
    repo.guardar(lead.con(etapa=Etapa.COTIZADO, ultima_cotizacion={"id": "C-1"}))
    leido = repo.obtener("L-1")
    assert leido is not None
    assert (leido.etapa, leido.ultima_cotizacion, leido.explicacion) == (
        Etapa.COTIZADO,
        {"id": "C-1"},
        ("L01: x",),
    )
    assert [x.id for x in repo.listar()] == ["L-1"]


def test_agenda_indice_unico_impide_doble_reserva(dsn: str) -> None:
    repo = RepoAgenda(dsn)
    repo.migrar()
    inicio = datetime(2030, 1, 7, 9, tzinfo=ZONA)
    cita = Cita("A-1", "L-1", inicio, Modalidad.VIDEOLLAMADA)
    repo.reservar(cita)
    with pytest.raises(HorarioOcupado):
        repo.reservar(Cita("A-2", "L-2", inicio, Modalidad.VIDEOLLAMADA))
    repo.actualizar(cita.cancelar())
    repo.reservar(Cita("A-3", "L-2", inicio, Modalidad.VIDEOLLAMADA))  # libre tras cancelar
    assert inicio in repo.ocupados(inicio, inicio)
    assert [c.id for c in repo.por_lead("L-2")] == ["A-3"]


def test_cotizaciones_se_guardan(dsn: str) -> None:
    repo = RepoCotizaciones(dsn)
    repo.migrar()
    repo.guardar(Cotizacion("C-1", "L-1", "hotelos", "HotelOS", 1, 2, 3, ("P01: x",)))
