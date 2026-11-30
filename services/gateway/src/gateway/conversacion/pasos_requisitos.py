"""Pasos 4-8: requisitos del proyecto y datos de calificación."""

from gateway.conversacion import textos as t
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.opciones import elegida, ofrecer
from gateway.conversacion.pasos_cierre import cotizar
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Paso, Sesion

USUARIOS = {"Menos de 100": "20", "Entre 100 y 499": "150", "500 o más": "600"}
URGENCIA = {"Urgente (menos de 1 mes)": "alta", "Sin afán": "normal"}
PRESUPUESTO = {
    "Menos de 1 millón": "500000",
    "Entre 1 y 3 millones": "2000000",
    "Más de 3 millones": "4000000",
    "Prefiero no decirlo": "0",
}
SI_NO = {"Sí": "si", "No": "no"}


def _repetir(sesion: Sesion) -> Respuesta:
    return Respuesta().decir(t.NO_ENTENDI).ofrecer(*sesion.opciones)


def pagos(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    valor = elegida(sesion, texto)
    if valor is None:
        return _repetir(sesion)
    sesion.datos.setdefault("requisitos", {})["pagos"] = valor
    sesion.paso = Paso.USUARIOS
    return ofrecer(sesion, Respuesta().decir(t.PREGUNTA_USUARIOS), USUARIOS)


def usuarios(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    valor = elegida(sesion, texto)
    if valor is None:
        return _repetir(sesion)
    sesion.datos["requisitos"]["usuarios"] = valor
    sesion.paso = Paso.URGENCIA
    return ofrecer(sesion, Respuesta().decir(t.PREGUNTA_URGENCIA), URGENCIA)


def urgencia(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    valor = elegida(sesion, texto)
    if valor is None:
        return _repetir(sesion)
    sesion.datos["requisitos"]["urgencia"] = valor
    sesion.paso = Paso.PRESUPUESTO
    return ofrecer(sesion, Respuesta().decir(t.PREGUNTA_PRESUPUESTO), PRESUPUESTO)


def presupuesto(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    valor = elegida(sesion, texto)
    if valor is None:
        return _repetir(sesion)
    sesion.datos["presupuesto_cop"] = int(valor)
    sesion.paso = Paso.DECISOR
    return ofrecer(sesion, Respuesta().decir(t.PREGUNTA_DECISOR), SI_NO)


def decisor(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    valor = elegida(sesion, texto)
    if valor is None:
        return _repetir(sesion)
    sesion.datos["es_decisor"] = valor == "si"
    sesion.paso = Paso.TELEFONO
    if sesion.datos.get("telefono"):  # por WhatsApp ya tenemos el número
        return telefono(ctx, sesion, "")
    return ofrecer(sesion, Respuesta().decir(t.PREGUNTA_TELEFONO), {"Omitir": ""})


def telefono(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    digitos = "".join(c for c in texto if c.isdigit() or c == "+")[:20]
    if elegida(sesion, texto) is None and digitos:
        sesion.datos["telefono"] = digitos
    ctx.herramientas.actualizar_lead(
        sesion.lead_id,
        {
            "telefono": sesion.datos.get("telefono", ""),
            "presupuesto_cop": sesion.datos.get("presupuesto_cop", 0),
            "urgencia": sesion.datos["requisitos"].get("urgencia", "normal"),
            "es_decisor": sesion.datos.get("es_decisor", False),
        },
    )
    return cotizar(ctx, sesion)
