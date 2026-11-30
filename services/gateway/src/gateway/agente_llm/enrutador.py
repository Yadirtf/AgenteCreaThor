"""Elige el modo de conversación: LLM si está configurado y responde; si no, el guiado.

Si el LLM falla a mitad de una conversación, esa sesión sigue en modo guiado
(degradación elegante: el cliente nunca se queda sin respuesta).
"""

import logging

from gateway.agente_llm.cliente import ErrorLLM
from gateway.agente_llm.conversador import Conversador
from gateway.agente_llm.prompt import DISCULPA_GUIADO
from gateway.conversacion.flujo import Flujo
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Sesion

log = logging.getLogger(__name__)


class Enrutador:
    def __init__(self, flujo: Flujo, conversador: Conversador | None = None) -> None:
        self._flujo = flujo
        self._conversador = conversador

    @property
    def modo(self) -> str:
        return "llm" if self._conversador else "guiado"

    def responder(self, sesion: Sesion, texto: str | None) -> Respuesta:
        texto = (texto or "").strip()[:1000]
        if self._conversador is None or sesion.datos.get("modo") == "guiado":
            return self._flujo.responder(sesion, texto)
        if not texto:
            return self._conversador.iniciar(sesion)
        try:
            return self._conversador.responder(sesion, texto)
        except ErrorLLM as error:
            log.warning(
                "LLM no disponible; la sesión pasa a modo guiado",
                extra={"datos": {"error": str(error)[:300]}},
            )
            guiado = self._flujo.responder(sesion, "")  # reinicia el flujo guiado
            sesion.datos["modo"] = "guiado"
            return Respuesta(
                mensajes=[DISCULPA_GUIADO, *guiado.mensajes[1:]], opciones=guiado.opciones
            )
