"""Configuración por variables de entorno."""

from pydantic import field_validator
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
    # Conversación con LLM (OpenRouter u otra API compatible con OpenAI). Sin clave: modo guiado.
    llm_api_key: str = ""
    llm_modelo: str = "openai/gpt-4o-mini"
    llm_url: str = "https://openrouter.ai/api/v1"
    llm_timeout_s: float = 25.0
    nombre_asesora: str = "Sofía"

    @field_validator("llm_api_key", "llm_modelo", "llm_url", mode="after")
    @classmethod
    def _sin_espacios(cls, valor: str) -> str:
        return valor.strip()  # tolera .env editados en Windows (\r al final)
