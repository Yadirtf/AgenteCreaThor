"""Puertos de notificaciones."""

from typing import Protocol


class Canal(Protocol):
    nombre: str

    def enviar(self, texto: str) -> None: ...


class RegistroIdempotencia(Protocol):
    def ya_procesado(self, evento_id: str) -> bool: ...

    def marcar(self, evento_id: str) -> None: ...
