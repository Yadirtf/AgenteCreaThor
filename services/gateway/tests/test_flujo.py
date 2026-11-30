import pytest
from dobles import Sistema

from gateway.conversacion.contexto import Contexto
from gateway.conversacion.flujo import Flujo
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Paso, Sesion


class Charla:
    def __init__(self, sistema: Sistema) -> None:
        self.flujo = Flujo(Contexto(sistema.herramientas))
        self.sesion = Sesion()

    def __call__(self, texto: str = "") -> Respuesta:
        return self.flujo.responder(self.sesion, texto)

    def hasta_cotizar(self) -> Respuesta:
        for texto in ["", "Sí, autorizo", "Ana", "tengo un hotel", "HotelOS", "Sí",
                      "Entre 100 y 499", "Sin afán", "Más de 3 millones", "Sí"]:  # fmt: skip
            self(texto)
        return self("3001234567")


@pytest.fixture
def sistema() -> Sistema:
    return Sistema()


def test_saludo_se_presenta_como_asistente_y_pide_consentimiento(sistema: Sistema) -> None:
    r = Charla(sistema)()
    assert "no soy una persona" in r.mensajes[0]
    assert "Ley 1581" in r.mensajes[1]
    assert r.opciones == ["Sí, autorizo", "No"]


def test_sin_consentimiento_no_registra(sistema: Sistema) -> None:
    charla = Charla(sistema)
    charla()
    charla("No")
    assert sistema.crm.leads == {}


def test_flujo_completo_hasta_cita(sistema: Sistema) -> None:
    charla = Charla(sistema)
    r = charla.hasta_cotizar()
    assert any("entre $4.200.000 y $5.040.000" in m for m in r.mensajes)
    assert any("P01" in m for m in r.mensajes)  # explicación de las reglas
    assert sistema.cotizador.requisitos == {"pagos": "si", "usuarios": "150", "urgencia": "normal"}
    lead = sistema.crm.leads[charla.sesion.lead_id]
    assert (lead["telefono"], lead["presupuesto_cop"], lead["es_decisor"]) == (
        "3001234567", 4_000_000, True,
    )  # fmt: skip
    r = charla("Sí, agendar reunión")
    r = charla(r.opciones[0])
    assert "Reunión agendada" in r.mensajes[0]
    assert charla.sesion.paso is Paso.FIN


def test_busqueda_recomienda_segun_necesidad(sistema: Sistema) -> None:
    charla = Charla(sistema)
    for texto in ["", "si", "Ana"]:
        charla(texto)
    assert charla("Quiero algo para mi hotel").opciones == ["HotelOS"]


def test_opcion_invalida_repite_opciones(sistema: Sistema) -> None:
    charla = Charla(sistema)
    for texto in ["", "si", "Ana", "hotel", "HotelOS"]:
        charla(texto)
    r = charla("banana")
    assert r.opciones == ["Sí", "No"]


def test_pedir_humano_escala(sistema: Sistema) -> None:
    charla = Charla(sistema)
    for texto in ["", "si", "Ana"]:
        charla(texto)
    r = charla("prefiero hablar con una persona")
    assert "Yadir" in r.mensajes[0]
    assert len(sistema.crm.escalados) == 1


def test_escenario_cotizador_caido(sistema: Sistema) -> None:
    sistema.cotizador.caido = True
    r = Charla(sistema).hasta_cotizar()
    assert any("parte de $3.500.000" in m for m in r.mensajes)


def test_escenario_agenda_caida(sistema: Sistema) -> None:
    charla = Charla(sistema)
    charla.hasta_cotizar()
    sistema.agenda.caido = True
    r = charla("Sí, agendar reunión")
    assert "no puedo ver la agenda" in r.mensajes[0]
    r = charla("el jueves en la tarde")
    assert "jueves en la tarde" in r.mensajes[0]
    assert "Horario preferido: el jueves en la tarde" in sistema.crm.escalados[0]


def test_escenario_catalogo_caido(sistema: Sistema) -> None:
    sistema.catalogo.caido = True
    charla = Charla(sistema)
    for texto in ["", "si", "Ana"]:
        charla(texto)
    r = charla("tengo un hotel")
    assert "no puedo consultar el catálogo" in r.mensajes[0]


def test_escenario_crm_caido_encola_y_reintenta(sistema: Sistema) -> None:
    sistema.crm.caido = True
    charla = Charla(sistema)
    for texto in ["", "si", "Ana", "hotel"]:
        charla(texto)
    assert sistema.pendientes.cantidad == 1
    sistema.crm.caido = False
    sistema.pendientes.reintentar()
    assert sistema.pendientes.cantidad == 0
    assert charla.sesion.lead_id in sistema.crm.leads


def test_horario_tomado_ofrece_otros(sistema: Sistema) -> None:
    charla = Charla(sistema)
    charla.hasta_cotizar()
    r = charla("Sí, agendar reunión")
    sistema.agenda.tomado = True
    r = charla(r.opciones[0])
    assert "acaba de ocupar" in r.mensajes[0]
