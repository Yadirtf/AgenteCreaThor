"""Cliente de chat con herramientas para APIs compatibles con OpenAI (OpenRouter por defecto)."""

import logging
from typing import Any

import httpx

log = logging.getLogger(__name__)


class ErrorLLM(Exception):
    """El modelo no respondió o respondió algo inutilizable: se pasa al modo guiado."""


class ClienteLLM:
    def __init__(
        self,
        api_key: str,
        modelo: str,
        url_base: str = "https://openrouter.ai/api/v1",
        timeout_s: float = 25.0,
        transporte: httpx.BaseTransport | None = None,
    ) -> None:
        self.modelo = modelo
        self._cliente = httpx.Client(
            base_url=url_base.rstrip("/"),
            timeout=timeout_s,
            transport=transporte,
            headers={
                "Authorization": f"Bearer {api_key}",
                "X-Title": "CreaThor - asistente comercial",
            },
        )

    def completar(
        self, mensajes: list[dict[str, Any]], herramientas: list[dict[str, Any]]
    ) -> dict[str, Any]:
        """Devuelve el mensaje del asistente (``content`` y/o ``tool_calls``)."""
        cuerpo = {
            "model": self.modelo,
            "messages": mensajes,
            "tools": herramientas,
            "temperature": 0.6,
            "max_tokens": 600,
        }
        try:
            r = self._cliente.post("/chat/completions", json=cuerpo)
        except httpx.HTTPError as error:
            raise ErrorLLM(f"sin conexión con el LLM: {error}") from error
        if r.status_code != 200:
            raise ErrorLLM(f"LLM respondió {r.status_code}: {r.text[:300]}")
        try:
            mensaje: dict[str, Any] = r.json()["choices"][0]["message"]
        except (ValueError, KeyError, IndexError, TypeError) as error:
            raise ErrorLLM(f"respuesta inesperada del LLM: {r.text[:300]}") from error
        return mensaje
