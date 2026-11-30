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
    nivel_log: str = "INFO"
