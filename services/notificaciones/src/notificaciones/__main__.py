"""Consumidor: python -m notificaciones (escalable: --scale notificaciones=2)."""

import logging
from pathlib import Path

from comun import logs
from comun.eventos.consumidor import ConsumidorKafka
from comun.eventos.kafka_productor import ProductorKafka
from notificaciones import salud
from notificaciones.adaptadores.canales import CanalConsola, CanalTelegram
from notificaciones.adaptadores.idempotencia import RegistroEnMemoria, RegistroRedis
from notificaciones.adaptadores.seguimientos import SeguimientosEnMemoria, SeguimientosRedis
from notificaciones.config import Config
from notificaciones.probar_telegram import probar
from notificaciones.procesador import Procesador
from notificaciones.puertos import AgendaSeguimientos, Canal, RegistroIdempotencia
from notificaciones.seguimiento import Seguidor

log = logging.getLogger("notificaciones")


def _canal(config: Config) -> Canal:
    if config.telegram_token and config.telegram_chat_id:
        return CanalTelegram(config.telegram_token, config.telegram_chat_id)
    return CanalConsola(Path(config.carpeta_pdf))


def _registro(config: Config) -> RegistroIdempotencia:
    return RegistroRedis(config.redis_url) if config.redis_url else RegistroEnMemoria()


def _seguimientos(config: Config) -> AgendaSeguimientos:
    return SeguimientosRedis(config.redis_url) if config.redis_url else SeguimientosEnMemoria()


def main() -> None:
    config = Config()
    logs.configurar("ms-notificaciones", config.nivel_log)
    salud.iniciar(config.puerto_salud)
    salud.habilitar_prueba(config.token_interno, lambda: probar(config))
    canal = _canal(config)
    diagnostico = canal.verificar()
    salud.informar(canal=canal.nombre, diagnostico=diagnostico)
    if canal.nombre == "telegram" and not diagnostico.startswith("ok"):
        log.error("TELEGRAM NO ESTÁ LISTO: %s", diagnostico)
    else:
        log.info("canal de avisos: %s · %s", canal.nombre, diagnostico)
    seguidor = Seguidor(_seguimientos(config), canal, espera_s=config.seguimiento_horas * 3600)
    seguidor.iniciar()
    procesador = Procesador(
        canal, _registro(config), ProductorKafka(config.kafka_bootstrap), seguidor
    )
    ConsumidorKafka(config.kafka_bootstrap, config.kafka_grupo).ejecutar(procesador.manejar)


if __name__ == "__main__":
    main()
