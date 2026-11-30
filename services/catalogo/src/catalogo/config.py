"""Configuración por variables de entorno (12-factor)."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="CATALOGO_")

    puerto: int = 50051
    database_url: str = ""  # vacío = repositorio en memoria
    nivel_log: str = "INFO"
