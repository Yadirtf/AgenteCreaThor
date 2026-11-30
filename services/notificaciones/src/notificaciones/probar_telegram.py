"""Prueba de Telegram de punta a punta: make probar-telegram

Revisa token y chat, y envía un mensaje de prueba. Imprime la causa exacta si falla.
"""

import sys

from notificaciones.adaptadores.canales import CanalTelegram, ErrorTelegram
from notificaciones.config import Config


def main() -> int:
    config = Config()
    if not (config.telegram_token and config.telegram_chat_id):
        print("✗ Faltan TELEGRAM_TOKEN o TELEGRAM_CHAT_ID en .env.")
        print("  Después de editar .env ejecuta: docker compose up -d notificaciones")
        return 1
    canal = CanalTelegram(config.telegram_token, config.telegram_chat_id)
    diagnostico = canal.verificar()
    print(f"Token y chat: {diagnostico}")
    if not diagnostico.startswith("ok"):
        return 1
    try:
        canal.enviar("✅ Prueba de CreaThor: los avisos al ingeniero llegan a este chat.")
    except ErrorTelegram as error:
        print(f"✗ No se pudo enviar: {error}")
        return 1
    print("✓ Mensaje de prueba enviado. Revisa Telegram.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
