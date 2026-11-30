"""Entidades del cotizador (sin I/O)."""

from dataclasses import dataclass, field


@dataclass(frozen=True, slots=True)
class InfoServicio:
    """Lo que el cotizador necesita saber del catálogo."""

    id: str
    nombre: str
    categoria: str
    precio_base_cop: int
    semanas_estimadas: int


@dataclass(frozen=True, slots=True)
class Cotizacion:
    id: str
    lead_id: str
    servicio_id: str
    servicio_nombre: str
    precio_min_cop: int
    precio_max_cop: int
    semanas_estimadas: int
    reglas_aplicadas: tuple[str, ...]
    advertencias: tuple[str, ...] = field(default_factory=tuple)
    requiere_revision_humana: bool = False
    catalogo_en_cache: bool = False


class CatalogoNoDisponible(RuntimeError):
    """Ni el catálogo ni su caché pudieron responder."""


class ServicioDesconocido(LookupError):
    pass
