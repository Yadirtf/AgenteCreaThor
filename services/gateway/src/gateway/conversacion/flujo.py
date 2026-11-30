"""Máquina de estados de la conversación de venta (modo guiado, sin LLM).

Funciona aunque no haya internet ni LLM: es el «modo degradado» del agente.
Hermes usa las mismas herramientas a través de MCP para conversar libremente.
"""

from collections.abc import Callable
from typing import Any

from gateway.conversacion import pasos_cierre as cierre
from gateway.conversacion import pasos_descubrimiento as descubrimiento
from gateway.conversacion import pasos_requisitos as requisitos
from gateway.conversacion import textos as t
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.interpretacion import normalizar, pide_humano
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Paso, Sesion

Manejador = Callable[[Contexto, Sesion, str], Respuesta]

PASOS: dict[Paso, Manejador] = {
    Paso.CONSENTIMIENTO: descubrimiento.consentimiento,
    Paso.NOMBRE: descubrimiento.nombre,
    Paso.NECESIDAD: descubrimiento.necesidad,
    Paso.SERVICIO: descubrimiento.servicio,
    Paso.PAGOS: requisitos.pagos,
    Paso.USUARIOS: requisitos.usuarios,
    Paso.URGENCIA: requisitos.urgencia,
    Paso.PRESUPUESTO: requisitos.presupuesto,
    Paso.DECISOR: requisitos.decisor,
    Paso.TELEFONO: requisitos.telefono,
    Paso.COTIZADO: cierre.cotizado,
    Paso.HORARIO: cierre.horario,
    Paso.HORARIO_LIBRE: cierre.horario_libre,
}


class Flujo:
    def __init__(self, contexto: Contexto) -> None:
        self._ctx = contexto

    def responder(self, sesion: Sesion, texto: str | None) -> Respuesta:
        texto = (texto or "").strip()[:1000]
        if not texto or normalizar(texto) == normalizar(t.REINICIAR):
            _reiniciar(sesion)
            return descubrimiento.inicio(sesion)
        if sesion.paso is Paso.CONSENTIMIENTO and not sesion.opciones:
            return descubrimiento.inicio(sesion)  # primer mensaje (p. ej. WhatsApp): saludar
        if pide_humano(texto) and sesion.datos.get("consentimiento"):
            return cierre.escalar(self._ctx, sesion, f"El cliente escribió: «{texto[:200]}»")
        manejador = PASOS.get(sesion.paso)
        if manejador is None:  # conversación terminada
            return Respuesta().decir(t.DESPEDIDA).ofrecer(t.REINICIAR)
        return manejador(self._ctx, sesion, texto)


def _reiniciar(sesion: Sesion) -> None:
    """Borra la conversación pero conserva de dónde escribe el cliente."""
    canal: dict[str, Any] = {k: sesion.datos[k] for k in ("canal", "telefono") if k in sesion.datos}
    sesion.datos.clear()
    sesion.datos.update(canal)
