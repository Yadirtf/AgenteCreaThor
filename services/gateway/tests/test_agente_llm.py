"""Conversación con LLM usando un modelo «guionizado» (sin red)."""

import json
from typing import Any

import httpx
from dobles import Sistema

from gateway.agente_llm.cliente import ClienteLLM
from gateway.agente_llm.conversador import Conversador
from gateway.agente_llm.ejecutor import Ejecutor
from gateway.agente_llm.enrutador import Enrutador
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.flujo import Flujo
from gateway.conversacion.sesion import Sesion


def llamada(herramienta: str, /, **args: Any) -> dict[str, Any]:
    return {
        "role": "assistant",
        "content": None,
        "tool_calls": [
            {"id": f"t-{herramienta}", "type": "function",
             "function": {"name": herramienta, "arguments": json.dumps(args)}}
        ],
    }  # fmt: skip


def texto(contenido: str) -> dict[str, Any]:
    return {"role": "assistant", "content": contenido}


class ModeloGuionizado:
    """Responde en orden los mensajes del guion y guarda lo que recibió."""

    def __init__(self, *guion: dict[str, Any] | int) -> None:
        self.guion = list(guion)
        self.peticiones: list[dict[str, Any]] = []

    def __call__(self, peticion: httpx.Request) -> httpx.Response:
        self.peticiones.append(json.loads(peticion.content))
        paso = self.guion.pop(0)
        if isinstance(paso, int):
            return httpx.Response(paso, text="error")
        return httpx.Response(200, json={"choices": [{"message": paso}]})


def armar(modelo: ModeloGuionizado) -> tuple[Enrutador, Sistema]:
    s = Sistema()
    cliente = ClienteLLM("clave", "modelo", "http://llm", transporte=httpx.MockTransport(modelo))
    conversador = Conversador(cliente, Ejecutor(s.herramientas))
    return Enrutador(Flujo(Contexto(s.herramientas)), conversador), s


def test_saludo_natural_sin_llamar_al_modelo() -> None:
    modelo = ModeloGuionizado()
    chat, _ = armar(modelo)
    r = chat.responder(Sesion(), "")
    assert "Sofía" in r.mensajes[0] and modelo.peticiones == []


def test_cotiza_con_el_motor_y_no_con_el_modelo() -> None:
    modelo = ModeloGuionizado(
        llamada("registrar_cliente", nombre="Adrian", consentimiento_datos=True, negocio="hotel"),
        llamada("cotizar", servicio_id="hotelos", pagos=True, usuarios=150, urgencia="alta"),
        texto("**Listo, Adrian.** Te sale entre $4.200.000 y $5.040.000.\n\nSube por la pasarela."),
    )
    chat, s = armar(modelo)
    sesion = Sesion()
    chat.responder(sesion, "")
    r = chat.responder(sesion, "sí autorizo, cotízame HotelOS con pagos, 150 usuarios, urgente")
    assert r.mensajes == [
        "Listo, Adrian. Te sale entre $4.200.000 y $5.040.000.",
        "Sube por la pasarela.",
    ]
    assert s.crm.leads[sesion.lead_id]["negocio"] == "hotel"
    assert s.cotizador.requisitos == {"usuarios": "150", "pagos": "si", "urgencia": "alta"}
    ultimo = modelo.peticiones[-1]["messages"]
    assert ultimo[0]["role"] == "system" and "NUNCA inventes precios" in ultimo[0]["content"]
    assert ultimo[-1]["role"] == "tool" and "4200000" in ultimo[-1]["content"]


def test_no_guarda_datos_sin_consentimiento() -> None:
    modelo = ModeloGuionizado(
        llamada("registrar_cliente", nombre="Ana", consentimiento_datos=False),
        llamada("cotizar", servicio_id="hotelos"),
        texto("¿Me autorizas a guardar tus datos?"),
    )
    chat, s = armar(modelo)
    sesion = Sesion()
    chat.responder(sesion, "hola")
    assert s.crm.leads == {}
    resultados = [m for m in modelo.peticiones[-1]["messages"] if m["role"] == "tool"]
    assert all("error" in m["content"] for m in resultados)


def test_escalar_avisa_al_ingeniero() -> None:
    modelo = ModeloGuionizado(
        llamada("registrar_cliente", nombre="Luis", consentimiento_datos=True),
        llamada("escalar_a_humano", motivo="Quiere hablar con Yadir"),
        texto("Listo, Yadir te escribe en un rato."),
    )
    chat, s = armar(modelo)
    chat.responder(Sesion(), "quiero hablar con Yadir")
    assert s.crm.escalados == ["Quiere hablar con Yadir"]


def test_si_el_llm_falla_pasa_al_modo_guiado() -> None:
    chat, _ = armar(ModeloGuionizado(503))
    sesion = Sesion()
    r = chat.responder(sesion, "hola")
    assert r.mensajes[0].startswith("Disculpa")
    assert "Sí, autorizo" in r.opciones
    r2 = chat.responder(sesion, "Sí, autorizo")  # ya no consulta al LLM
    assert r2.mensajes == ["¡Gracias! ¿Cómo te llamas?"]


def test_herramienta_desconocida_no_rompe() -> None:
    modelo = ModeloGuionizado(llamada("borrar_todo"), texto("¿En qué te ayudo?"))
    chat, _ = armar(modelo)
    assert chat.responder(Sesion(), "hola").mensajes == ["¿En qué te ayudo?"]


def test_saludo_con_nombre_de_marca_no_se_repite() -> None:
    from gateway.agente_llm.prompt import instrucciones, saludo

    assert "te habla el equipo de CreaThor." in saludo("CreaThor")
    assert "te habla Sofía de CreaThor." in saludo("Sofía")
    assert instrucciones("CreaThor").startswith("Eres parte del equipo comercial de CreaThor")
    assert instrucciones("Sofía").startswith("Eres Sofía, del equipo comercial de CreaThor")
