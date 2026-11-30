"""Dependencias que los pasos de la conversación necesitan."""

from dataclasses import dataclass

from gateway.herramientas import Herramientas


@dataclass(frozen=True)
class Contexto:
    herramientas: Herramientas
