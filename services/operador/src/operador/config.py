"""Configuración por variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="OPERADOR_")

    socket_docker: str = "/var/run/docker.sock"
    proyecto: str = ""  # nombre del proyecto Compose; vacío = se detecta solo
    autocuracion_s: float = 15  # cada cuánto se buscan réplicas unhealthy
    nivel_log: str = "INFO"
