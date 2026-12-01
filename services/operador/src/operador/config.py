"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="OPERADOR_")

    puerto: int = 8004
    token_interno: str = ""  # obligatorio: sin token el operador no arranca
    socket_docker: str = "/var/run/docker.sock"
    proyecto: str = ""  # nombre del proyecto Compose; vacío = se detecta solo
    autocuracion_s: float = 15  # cada cuánto se buscan réplicas unhealthy; 0 = apagada
    nivel_log: str = "INFO"
