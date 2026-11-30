"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NOTIFICACIONES_")

    kafka_bootstrap: str = "localhost:9092"
    kafka_grupo: str = "grupo-notificaciones"
    redis_url: str = ""
    telegram_token: str = ""
    telegram_chat_id: str = ""
    puerto_salud: int = 8003
    seguimiento_horas: float = 48  # en la demo se puede bajar (p. ej. 0.02 = 72 s)
    carpeta_pdf: str = "/tmp/cotizaciones"  # noqa: S108 (canal consola)
    nivel_log: str = "INFO"
