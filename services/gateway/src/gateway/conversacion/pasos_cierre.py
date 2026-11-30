"""Pasos finales: cotización explicada, agenda y escalamiento."""

from gateway.conversacion import textos as t
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.interpretacion import es_si, formatear_cop
from gateway.conversacion.opciones import elegida, ofrecer
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Paso, Sesion

QUE_SIGUE = {"Sí, agendar reunión": "agendar", t.HABLAR_HUMANO: "humano", "Por ahora no": "fin"}


def cotizar(ctx: Contexto, sesion: Sesion) -> Respuesta:
    resultado = ctx.herramientas.cotizar(
        sesion.datos["servicio_id"], sesion.lead_id, sesion.datos.get("requisitos", {})
    )
    r = Respuesta()
    cotizacion = resultado.get("cotizacion")
    if cotizacion:
        r.decir(
            t.COTIZACION.format(
                servicio=cotizacion["servicio"],
                minimo=formatear_cop(cotizacion["precio_min_cop"]),
                maximo=formatear_cop(cotizacion["precio_max_cop"]),
                semanas=cotizacion["semanas_estimadas"],
            )
        )
        if cotizacion["reglas_aplicadas"]:
            r.decir(t.POR_QUE + "\n" + "\n".join(f"• {x}" for x in cotizacion["reglas_aplicadas"]))
        if cotizacion["catalogo_en_cache"]:
            r.decir(t.EN_CACHE)
        r.decir(t.ACLARACION)
    else:
        precio = formatear_cop(int(sesion.datos.get("precio_base_cop", 0)))
        r.decir(t.COTIZADOR_CAIDO.format(precio=precio))
    sesion.paso = Paso.COTIZADO
    return ofrecer(sesion, r.decir(t.QUE_SIGUE), QUE_SIGUE)


def cotizado(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    eleccion = elegida(sesion, texto) or ("agendar" if es_si(texto) else None)
    if eleccion == "agendar":
        return mostrar_horarios(ctx, sesion, Respuesta())
    if eleccion == "humano":
        return escalar(ctx, sesion, "El cliente pidió hablar con Yadir")
    sesion.paso = Paso.FIN
    return Respuesta().decir(t.DESPEDIDA).ofrecer(t.REINICIAR)


def mostrar_horarios(ctx: Contexto, sesion: Sesion, r: Respuesta) -> Respuesta:
    resultado = ctx.herramientas.ver_disponibilidad(7)
    if not resultado["disponible"]:
        sesion.paso = Paso.HORARIO_LIBRE
        return r.decir(t.AGENDA_CAIDA)
    sesion.paso = Paso.HORARIO
    espacios = {e["etiqueta"]: e["inicio"] for e in resultado["espacios"][:6]}
    return ofrecer(sesion, r.decir(t.ELEGIR_HORARIO), espacios)


def horario(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    inicio = elegida(sesion, texto)
    if inicio is None:
        return Respuesta().decir(t.NO_ENTENDI).ofrecer(*sesion.opciones)
    resultado = ctx.herramientas.agendar(sesion.lead_id, inicio)
    if resultado.get("cita"):
        sesion.paso = Paso.FIN
        etiqueta = next(k for k, v in sesion.opciones.items() if v == inicio)
        return Respuesta().decir(t.CITA_OK.format(etiqueta=etiqueta)).ofrecer(t.REINICIAR)
    if not resultado["disponible"]:
        sesion.paso = Paso.HORARIO_LIBRE
        return Respuesta().decir(t.AGENDA_CAIDA)
    return mostrar_horarios(ctx, sesion, Respuesta().decir(t.HORARIO_TOMADO))


def horario_libre(ctx: Contexto, sesion: Sesion, texto: str) -> Respuesta:
    """Plan B cuando la agenda está caída: se anota la preferencia y se escala."""
    preferencia = texto.strip()[:200]
    ctx.herramientas.escalar_a_humano(
        sesion.lead_id, f"Agenda no disponible. Horario preferido: {preferencia}"
    )
    sesion.paso = Paso.FIN
    return Respuesta().decir(t.HORARIO_ANOTADO.format(texto=preferencia)).ofrecer(t.REINICIAR)


def escalar(ctx: Contexto, sesion: Sesion, motivo: str) -> Respuesta:
    ctx.herramientas.escalar_a_humano(sesion.lead_id, motivo)
    sesion.paso = Paso.FIN
    return Respuesta().decir(t.ESCALADO).ofrecer(t.REINICIAR)
