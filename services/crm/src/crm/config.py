"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="CRM_")

    puerto: int = 8001
    database_url: str = ""
    kafka_bootstrap: str = ""
    kafka_grupo: str = "grupo-crm"
    token_interno: str = ""
    nivel_log: str = "INFO"
