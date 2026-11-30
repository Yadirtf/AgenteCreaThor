"""Canales de aviso: Telegram (real) y consola (desarrollo y demo sin internet)."""

import logging
import re
from pathlib import Path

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

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None:
        self._carpeta.mkdir(parents=True, exist_ok=True)
        ruta = self._carpeta / _nombre_seguro(nombre)
        ruta.write_bytes(contenido)
        log.info("documento generado", extra={"datos": {"ruta": str(ruta), "leyenda": leyenda}})


class CanalTelegram:
    nombre = "telegram"

    def __init__(self, token: str, chat_id: str, timeout_s: float = 10.0) -> None:
        self._base = f"https://api.telegram.org/bot{token}"
        self._chat_id = chat_id
        self._cliente = httpx.Client(timeout=timeout_s)

    def enviar(self, texto: str) -> None:
        r = self._cliente.post(
            f"{self._base}/sendMessage", json={"chat_id": self._chat_id, "text": texto}
        )
        r.raise_for_status()

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None:
        r = self._cliente.post(
            f"{self._base}/sendDocument",
            data={"chat_id": self._chat_id, "caption": leyenda[:1000]},
            files={"document": (_nombre_seguro(nombre), contenido, "application/pdf")},
        )
        r.raise_for_status()
