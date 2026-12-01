"""Prueba de Telegram de punta a punta: make probar-telegram (o el botón del panel admin).

Revisa token y chat, y envía un mensaje de prueba. Informa la causa exacta si falla.
"""

import sys

from notificaciones.adaptadores.canales import CanalTelegram, ErrorTelegram
from notificaciones.config import Config

MENSAJE = "✅ Prueba de CreaThor: los avisos al ingeniero llegan a este chat."


def probar(config: Config) -> tuple[bool, list[str]]:
    """Devuelve (éxito, líneas explicativas). No lanza excepciones."""
    if not (config.telegram_token and config.telegram_chat_id):
        return False, [
            "✗ Faltan TELEGRAM_TOKEN o TELEGRAM_CHAT_ID en .env.",
            "  Después de editar .env ejecuta: docker compose up -d notificaciones",
        ]
    canal = CanalTelegram(config.telegram_token, config.telegram_chat_id)
    diagnostico = canal.verificar()
    lineas = [f"Token y chat: {diagnostico}"]
    if not diagnostico.startswith("ok"):
        return False, lineas
    try:
        canal.enviar(MENSAJE)
    except ErrorTelegram as error:
        return False, [*lineas, f"✗ No se pudo enviar: {error}"]
    return True, [*lineas, "✓ Mensaje de prueba enviado. Revisa Telegram."]


def main() -> int:
    exito, lineas = probar(Config())
    print("\n".join(lineas))
    return 0 if exito else 1


if __name__ == "__main__":
    sys.exit(main())
