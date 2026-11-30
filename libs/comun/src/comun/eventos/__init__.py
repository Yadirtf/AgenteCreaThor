"""Eventos de dominio publicados en Kafka."""

from comun.eventos.productor import Productor, ProductorEnMemoria
from comun.eventos.sobre import Evento, TipoEvento

__all__ = ["Evento", "Productor", "ProductorEnMemoria", "TipoEvento"]
