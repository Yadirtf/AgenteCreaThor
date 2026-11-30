"""Conversación libre con LLM: el modelo conversa, las herramientas (y el motor) deciden."""

import json
import logging
import re
from typing import Any

from gateway.agente_llm.cliente import ClienteLLM, ErrorLLM
from gateway.agente_llm.definiciones import HERRAMIENTAS
from gateway.agente_llm.ejecutor import Ejecutor
from gateway.agente_llm.prompt import instrucciones, saludo
from gateway.conversacion.respuesta import Respuesta
from gateway.conversacion.sesion import Sesion

log = logging.getLogger(__name__)
MAX_PASOS_HERRAMIENTAS = 6
MAX_HISTORIAL = 40
_MARKDOWN = re.compile(r"\*\*|__|^#+\s*", re.MULTILINE)


def _partir(texto: str) -> list[str]:
    """Separa en burbujas por párrafos, como escribe una persona en el chat."""
    limpio = _MARKDOWN.sub("", texto).strip()
    return [p.strip() for p in re.split(r"\n\s*\n", limpio) if p.strip()][:4]


class Conversador:
    def __init__(self, cliente: ClienteLLM, ejecutor: Ejecutor, asesora: str = "Sofía") -> None:
        self._llm = cliente
        self._ejecutor = ejecutor
        self._asesora = asesora

    def iniciar(self, sesion: Sesion) -> Respuesta:
        sesion.historial.clear()
        texto = saludo(self._asesora)
        sesion.historial.append({"role": "assistant", "content": texto})
        return Respuesta().decir(texto)

    def responder(self, sesion: Sesion, texto: str) -> Respuesta:
        """Lanza ``ErrorLLM`` si el modelo falla; el enrutador cae al modo guiado."""
        sesion.historial.append({"role": "user", "content": texto})
        for _ in range(MAX_PASOS_HERRAMIENTAS):
            mensaje = self._llm.completar(self._mensajes(sesion), HERRAMIENTAS)
            llamadas = mensaje.get("tool_calls") or []
            sesion.historial.append(_limpiar(mensaje))
            if not llamadas:
                burbujas = _partir(str(mensaje.get("content") or ""))
                if not burbujas:
                    raise ErrorLLM("el modelo respondió vacío")
                return Respuesta().decir(*burbujas)
            for llamada in llamadas:
                funcion = llamada.get("function", {})
                resultado = self._ejecutor.ejecutar(
                    sesion, str(funcion.get("name", "")), str(funcion.get("arguments", "{}"))
                )
                sesion.historial.append(
                    {
                        "role": "tool",
                        "tool_call_id": llamada.get("id", ""),
                        "content": json.dumps(resultado, ensure_ascii=False, default=str)[:4000],
                    }
                )
        raise ErrorLLM("demasiadas llamadas a herramientas seguidas")

    def _mensajes(self, sesion: Sesion) -> list[dict[str, Any]]:
        _recortar(sesion.historial)
        return [{"role": "system", "content": instrucciones(self._asesora)}, *sesion.historial]


def _limpiar(mensaje: dict[str, Any]) -> dict[str, Any]:
    limpio: dict[str, Any] = {"role": "assistant", "content": mensaje.get("content") or ""}
    if mensaje.get("tool_calls"):
        limpio["tool_calls"] = mensaje["tool_calls"]
    return limpio


def _recortar(historial: list[dict[str, Any]]) -> None:
    """Conserva los últimos mensajes empezando en un turno del cliente (no deja un
    resultado de herramienta huérfano al inicio)."""
    if len(historial) <= MAX_HISTORIAL:
        return
    corte = len(historial) - MAX_HISTORIAL
    while corte < len(historial) and historial[corte]["role"] != "user":
        corte += 1
    del historial[:corte]
