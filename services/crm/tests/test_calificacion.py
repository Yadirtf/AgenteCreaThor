"""Una prueba por regla de calificación de leads."""

import pytest

from crm.calificacion import Calificador
from crm.dominio import Etapa, Lead

CALIFICADOR = Calificador.desde_archivo()


def ids(lead: Lead) -> set[str]:
    return {r.split(":")[0] for r in CALIFICADOR.calificar(lead).explicacion}


BASE = Lead(id="L-1", nombre="Ana")


@pytest.mark.parametrize(
    ("lead", "regla"),
    [
        (BASE.con(presupuesto_cop=3_000_000), "L01"),
        (BASE.con(presupuesto_cop=1_000_000), "L02"),
        (BASE.con(urgencia="alta"), "L03"),
        (BASE.con(es_decisor=True), "L04"),
        (BASE.con(ultima_cotizacion={"id": "C-1"}), "L05"),
        (BASE.con(etapa=Etapa.CITA_AGENDADA), "L06"),
    ],
)
def test_cada_regla_de_puntaje(lead: Lead, regla: str) -> None:
    assert ids(lead) == {regla}


def test_lead_frio_no_califica() -> None:
    lead = CALIFICADOR.calificar(BASE)
    assert (lead.puntaje, lead.calificado) == (0, False)


def test_encadenamiento_califica_con_60_puntos() -> None:
    lead = CALIFICADOR.calificar(
        BASE.con(presupuesto_cop=5_000_000, es_decisor=True, urgencia="alta")
    )
    assert lead.puntaje == 70
    assert lead.calificado
    assert lead.prioridad == "alta"  # L10 → L11
    assert {"L10", "L11"} <= {r.split(":")[0] for r in lead.explicacion}


def test_pedir_humano_escala_con_prioridad_alta() -> None:
    lead = CALIFICADOR.calificar(BASE.con(pidio_humano=True))
    assert lead.calificado
    assert lead.prioridad == "alta"
