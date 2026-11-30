import pytest

from comun.eventos import Evento, ProductorEnMemoria, TipoEvento
from crm.adaptadores.memoria import RepositorioEnMemoria
from crm.calificacion import Calificador
from crm.casos_uso import Crm
from crm.dominio import Etapa, Lead, SinConsentimiento


@pytest.fixture
def productor() -> ProductorEnMemoria:
    return ProductorEnMemoria()


@pytest.fixture
def crm(productor: ProductorEnMemoria) -> Crm:
    return Crm(RepositorioEnMemoria(), Calificador.desde_archivo(), productor)


def lead(**kw: object) -> Lead:
    return Lead(id="L-1", nombre="Ana", consentimiento_datos=True).con(**kw)


def tipos(productor: ProductorEnMemoria) -> list[TipoEvento]:
    return [e.tipo for e in productor.publicados]


def test_sin_consentimiento_no_registra(crm: Crm) -> None:
    with pytest.raises(SinConsentimiento):
        crm.registrar(lead(consentimiento_datos=False))


def test_registro_publica_lead_creado(crm: Crm, productor: ProductorEnMemoria) -> None:
    crm.registrar(lead())
    assert tipos(productor) == [TipoEvento.LEAD_CREADO]


def test_registro_es_idempotente(crm: Crm, productor: ProductorEnMemoria) -> None:
    crm.registrar(lead())
    crm.registrar(lead(telefono="300"))
    assert len(crm.listar()) == 1
    assert crm.obtener("L-1").telefono == "300"
    assert tipos(productor) == [TipoEvento.LEAD_CREADO]


def test_calificado_se_publica_una_sola_vez(crm: Crm, productor: ProductorEnMemoria) -> None:
    crm.registrar(lead(presupuesto_cop=5_000_000, es_decisor=True, urgencia="alta"))
    crm.actualizar("L-1", {"negocio": "Hotel"})
    assert tipos(productor).count(TipoEvento.LEAD_CALIFICADO) == 1


def test_eventos_actualizan_etapa_y_puntaje(crm: Crm) -> None:
    crm.registrar(lead())
    crm.aplicar_evento(Evento(tipo=TipoEvento.COTIZACION_GENERADA, lead_id="L-1", datos={"x": 1}))
    assert crm.obtener("L-1").etapa is Etapa.COTIZADO
    crm.aplicar_evento(Evento(tipo=TipoEvento.CITA_AGENDADA, lead_id="L-1"))
    actualizado = crm.obtener("L-1")
    assert actualizado.etapa is Etapa.CITA_AGENDADA
    assert actualizado.puntaje == 30  # L05 + L06


def test_evento_de_lead_desconocido_se_ignora(crm: Crm) -> None:
    crm.aplicar_evento(Evento(tipo=TipoEvento.CITA_AGENDADA, lead_id="nadie"))
    assert crm.listar() == []


def test_escalar(crm: Crm, productor: ProductorEnMemoria) -> None:
    crm.registrar(lead())
    escalado = crm.escalar("L-1", "pidió hablar con una persona")
    assert escalado.etapa is Etapa.ESCALADO
    ultimo = productor.publicados[-1]
    assert (ultimo.tipo, ultimo.datos["prioridad"]) == (TipoEvento.LEAD_CALIFICADO, "alta")
