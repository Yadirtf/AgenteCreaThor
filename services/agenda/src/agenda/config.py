"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AGENDA_")

    puerto: int = 8002
    database_url: str = ""
    kafka_bootstrap: str = ""
    token_interno: str = ""
    nivel_log: str = "INFO"
