"""Entidades y reglas puras del catálogo (sin I/O)."""

import unicodedata
from dataclasses import dataclass, field


@dataclass(frozen=True, slots=True)
class Servicio:
    id: str
    nombre: str
    descripcion: str
    categoria: str
    precio_base_cop: int
    semanas_estimadas: int
    casos_de_uso: tuple[str, ...] = field(default_factory=tuple)


@dataclass(frozen=True, slots=True)
class Filtro:
    categoria: str = ""
    palabra_clave: str = ""
    presupuesto_max: int = 0  # 0 = sin límite

    def acepta(self, servicio: Servicio) -> bool:
        if self.categoria and servicio.categoria != self.categoria:
            return False
        if self.presupuesto_max and servicio.precio_base_cop > self.presupuesto_max:
            return False
        return not self.palabra_clave or _normalizar(self.palabra_clave) in _texto(servicio)


def _texto(servicio: Servicio) -> str:
    return _normalizar(" ".join([servicio.nombre, servicio.descripcion, *servicio.casos_de_uso]))


def _normalizar(texto: str) -> str:
    """Minúsculas y sin tildes: «Hotelería» encuentra «hoteleria»."""
    sin_tildes = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return sin_tildes.lower()


class ServicioNoEncontrado(LookupError):
    pass
