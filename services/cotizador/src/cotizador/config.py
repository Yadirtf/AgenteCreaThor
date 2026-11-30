"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="COTIZADOR_")

    puerto: int = 50052
    catalogo_addr: str = "localhost:50051"
    database_url: str = ""  # vacío = memoria
    redis_url: str = ""  # vacío = caché en memoria
    kafka_bootstrap: str = ""  # vacío = eventos en memoria (solo log)
    breaker_fallos: int = 3
    breaker_reinicio_s: int = 30
    nivel_log: str = "INFO"
