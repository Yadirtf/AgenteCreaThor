"""Puerto de publicación de eventos y su implementación en memoria (para pruebas)."""

from typing import Protocol

from comun.eventos.sobre import Evento


class Productor(Protocol):
    def publicar(self, evento: Evento) -> None: ...


class ProductorEnMemoria:
    """Guarda los eventos publicados; útil en pruebas y cuando Kafka está deshabilitado."""

    def __init__(self) -> None:
        self.publicados: list[Evento] = []

    def publicar(self, evento: Evento) -> None:
        self.publicados.append(evento)
