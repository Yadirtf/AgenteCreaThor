"""Canales de aviso: Telegram (real) y consola (desarrollo y demo sin internet)."""

import logging

import httpx

log = logging.getLogger(__name__)


class CanalConsola:
    nombre = "consola"

    def enviar(self, texto: str) -> None:
        log.info("AVISO AL INGENIERO\n" + texto)


class CanalTelegram:
    nombre = "telegram"

    def __init__(self, token: str, chat_id: str, timeout_s: float = 5.0) -> None:
        self._url = f"https://api.telegram.org/bot{token}/sendMessage"
        self._chat_id = chat_id
        self._cliente = httpx.Client(timeout=timeout_s)

    def enviar(self, texto: str) -> None:
        respuesta = self._cliente.post(self._url, json={"chat_id": self._chat_id, "text": texto})
        respuesta.raise_for_status()
