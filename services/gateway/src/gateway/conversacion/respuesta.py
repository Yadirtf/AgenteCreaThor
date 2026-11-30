"""Respuesta del agente al canal: mensajes + opciones sugeridas (botones)."""

from dataclasses import dataclass, field


@dataclass
class Respuesta:
    mensajes: list[str] = field(default_factory=list)
    opciones: list[str] = field(default_factory=list)

    def decir(self, *textos: str) -> "Respuesta":
        self.mensajes.extend(textos)
        return self

    def ofrecer(self, *opciones: str) -> "Respuesta":
        self.opciones = list(opciones)
        return self
