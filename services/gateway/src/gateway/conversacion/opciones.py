"""Ayudas para ofrecer opciones (botones) y leer la elegida."""

from gateway.conversacion.interpretacion import normalizar
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Sesion


def ofrecer(sesion: Sesion, respuesta: Respuesta, opciones: dict[str, str]) -> Respuesta:
    """Muestra las etiquetas y recuerda el valor interno de cada una."""
    sesion.opciones = opciones
    return respuesta.ofrecer(*opciones)


def elegida(sesion: Sesion, texto: str) -> str | None:
    """Valor de la opción que coincide con el texto (exacta o por prefijo)."""
    buscado = normalizar(texto)
    for etiqueta, valor in sesion.opciones.items():
        if normalizar(etiqueta) == buscado:
            return valor
    for etiqueta, valor in sesion.opciones.items():
        if buscado and normalizar(etiqueta).startswith(buscado):
            return valor
    return None
