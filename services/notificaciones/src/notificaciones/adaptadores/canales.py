"""Canales de aviso: Telegram (real) y consola (desarrollo y demo sin internet)."""

import logging
import re
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger(__name__)


def _nombre_seguro(nombre: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.-]", "_", nombre)[:80]


class CanalConsola:
    """Escribe el aviso en el log y guarda los adjuntos en una carpeta local."""

    nombre = "consola"

    def __init__(self, carpeta: Path = Path("/tmp/cotizaciones")) -> None:  # noqa: S108
        self._carpeta = carpeta

    def enviar(self, texto: str) -> None:
        log.info("AVISO AL INGENIERO\n" + texto)

    def verificar(self) -> str:
        return "sin Telegram: los avisos salen en los logs (faltan TELEGRAM_TOKEN y CHAT_ID)"

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None:
        self._carpeta.mkdir(parents=True, exist_ok=True)
        ruta = self._carpeta / _nombre_seguro(nombre)
        ruta.write_bytes(contenido)
        log.info("documento generado", extra={"datos": {"ruta": str(ruta), "leyenda": leyenda}})


class ErrorTelegram(Exception):
    """Telegram rechazó la petición; el mensaje trae su explicación («chat not found»…)."""


class CanalTelegram:
    nombre = "telegram"

    def __init__(
        self,
        token: str,
        chat_id: str,
        timeout_s: float = 10.0,
        transporte: httpx.BaseTransport | None = None,
    ) -> None:
        self._base = f"https://api.telegram.org/bot{token}"
        self._chat_id = chat_id
        self._cliente = httpx.Client(timeout=timeout_s, transport=transporte)

    def enviar(self, texto: str) -> None:
        self._llamar("sendMessage", json={"chat_id": self._chat_id, "text": texto})

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None:
        self._llamar(
            "sendDocument",
            data={"chat_id": self._chat_id, "caption": leyenda[:1000]},
            files={"document": (_nombre_seguro(nombre), contenido, "application/pdf")},
        )

    def verificar(self) -> str:
        """Comprueba token y chat sin enviar nada. Devuelve «ok» o la causa del problema."""
        try:
            bot = self._llamar("getMe")
            self._llamar("getChat", json={"chat_id": self._chat_id})
        except ErrorTelegram as error:
            return str(error)
        return f"ok (bot @{bot.get('username', '?')})"

    def _llamar(self, metodo: str, **kwargs: Any) -> dict[str, Any]:
        try:
            r = self._cliente.post(f"{self._base}/{metodo}", **kwargs)
        except httpx.HTTPError as error:
            raise ErrorTelegram(
                f"sin conexión con api.telegram.org ({type(error).__name__}): "
                "revisa internet, proxy o firewall del equipo"
            ) from error
        try:
            cuerpo = r.json()
        except ValueError:
            cuerpo = {}
        if r.status_code != 200 or not cuerpo.get("ok"):
            raise ErrorTelegram(_explicar(r.status_code, str(cuerpo.get("description", r.text))))
        resultado: dict[str, Any] = cuerpo.get("result") or {}
        return resultado


def _explicar(codigo: int, descripcion: str) -> str:
    pista = {
        401: "el TELEGRAM_TOKEN es inválido (cópialo de nuevo desde @BotFather)",
        404: "el TELEGRAM_TOKEN es inválido (cópialo de nuevo desde @BotFather)",
        400: "el TELEGRAM_CHAT_ID no es correcto, o aún no le escribiste /start a tu bot",
        403: "el bot fue bloqueado o no tiene permiso en ese chat",
    }.get(codigo, "error de Telegram")
    return f"Telegram {codigo}: {descripcion} → {pista}"
