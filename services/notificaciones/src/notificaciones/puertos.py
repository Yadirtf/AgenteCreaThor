"""Puertos de notificaciones."""

from typing import Any, Protocol


class Canal(Protocol):
    nombre: str

    def enviar(self, texto: str) -> None: ...

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None: ...

    def verificar(self) -> str:
        """«ok …» si el canal puede entregar; si no, la causa en lenguaje claro."""
        ...


class RegistroIdempotencia(Protocol):
    def ya_procesado(self, evento_id: str) -> bool: ...

    def marcar(self, evento_id: str) -> None: ...


class AgendaSeguimientos(Protocol):
    """Recordatorios de seguimiento a leads que cotizaron y no agendaron."""

    def programar(
        self, lead_id: str, vence_en: float, datos: dict[str, Any], intento: int
    ) -> None: ...

    def cancelar(self, lead_id: str) -> None: ...

    def vencidos(self, ahora: float) -> list[tuple[str, dict[str, Any], int]]: ...
