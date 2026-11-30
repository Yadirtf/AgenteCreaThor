"""Pasos 1-3: consentimiento, nombre, necesidad y elección del servicio."""

from gateway.conversacion import textos as t
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.interpretacion import (
    es_si,
    extraer_nombre,
    formatear_cop,
    palabras_clave,
)
from gateway.conversacion.opciones import elegida, ofrecer
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Paso, Sesion


def inicio(sesion: Sesion) -> Respuesta:
    sesion.paso = Paso.CONSENTIMIENTO
    r = Respuesta().decir(t.SALUDO, t.CONSENTIMIENTO)
    return ofrecer(sesion, r, {"Sí, autorizo": "si", "No": "no"})


def consentimiento(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    if elegida(sesion, texto) == "si" or es_si(texto):
        sesion.datos["consentimiento"] = True
        sesion.paso = Paso.NOMBRE
        return Respuesta().decir(t.PEDIR_NOMBRE)
    sesion.paso = Paso.FIN
    r = Respuesta().decir(t.SIN_CONSENTIMIENTO)
    resultado = ctx.herramientas.buscar_servicios()
    for s in resultado.get("servicios", []):
        r.decir(f"• {s['nombre']}: desde {formatear_cop(s['precio_base_cop'])} COP")
    return r.ofrecer(t.REINICIAR)


def nombre(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    sesion.datos["nombre"] = extraer_nombre(texto) or "amigo"
    sesion.paso = Paso.NECESIDAD
    return Respuesta().decir(t.PEDIR_NECESIDAD.format(nombre=sesion.datos["nombre"]))


def necesidad(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    sesion.datos["necesidad"] = texto.strip()[:500]
    _registrar_lead(ctx, sesion)
    servicios = _buscar(ctx, texto)
    if servicios is None:
        sesion.paso = Paso.FIN
        return Respuesta().decir(t.CATALOGO_CAIDO).ofrecer(t.HABLAR_HUMANO, t.REINICIAR)
    sesion.paso = Paso.SERVICIO
    r = Respuesta().decir(t.ELEGIR_SERVICIO)
    return ofrecer(sesion, r, {str(s["nombre"]): str(s["id"]) for s in servicios})


def servicio(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    servicio_id = elegida(sesion, texto)
    if servicio_id is None:
        return Respuesta().decir(t.NO_ENTENDI).ofrecer(*sesion.opciones)
    detalle = ctx.herramientas.detalle_servicio(servicio_id).get("servicio")
    sesion.datos["servicio_id"] = servicio_id
    r = Respuesta()
    if detalle:
        sesion.datos["precio_base_cop"] = detalle["precio_base_cop"]
        r.decir(
            t.DETALLE.format(
                nombre=detalle["nombre"],
                descripcion=detalle["descripcion"],
                precio=formatear_cop(detalle["precio_base_cop"]),
                semanas=detalle["semanas_estimadas"],
            )
        )
    sesion.paso = Paso.PAGOS
    return ofrecer(sesion, r.decir(t.PREGUNTA_PAGOS), {"Sí": "si", "No": "no"})


def _buscar(ctx: Contexto, texto: str) -> list[dict[str, object]] | None:
    """Busca por cada palabra clave; si nada coincide, devuelve todo el catálogo."""
    encontrados: dict[str, dict[str, object]] = {}
    for palabra in palabras_clave(texto)[:5]:
        resultado = ctx.herramientas.buscar_servicios(palabra)
        if not resultado["disponible"]:
            return None
        if resultado["coincide"]:
            encontrados.update({str(s["id"]): s for s in resultado["servicios"]})
    if encontrados:
        return list(encontrados.values())
    resultado = ctx.herramientas.buscar_servicios()
    return resultado["servicios"] if resultado["disponible"] else None


def _registrar_lead(ctx: Contexto, sesion: Sesion) -> None:
    ctx.herramientas.registrar_lead(
        {
            "id": sesion.lead_id,
            "nombre": sesion.datos.get("nombre", "Sin nombre"),
            "canal": sesion.datos.get("canal", "web"),
            "telefono": sesion.datos.get("telefono", ""),
            "necesidad": sesion.datos.get("necesidad", ""),
            "consentimiento_datos": True,
        }
    )
