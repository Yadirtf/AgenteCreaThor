"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="GATEWAY_")

    puerto: int = 8080
    catalogo_addr: str = "localhost:50051"
    cotizador_addr: str = "localhost:50052"
    crm_url: str = "http://localhost:8001"
    agenda_url: str = "http://localhost:8002"
    notificaciones_url: str = "http://localhost:8003"
    kafka_bootstrap: str = ""
    token_interno: str = ""
    timeout_s: float = 2.0
    origenes_permitidos: str = "http://localhost:8080"
    nivel_log: str = "INFO"
