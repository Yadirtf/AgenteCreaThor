"""Catálogo de servicios leído del mismo servicios.yaml del microservicio."""

import os
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

from creathor_consola.rutas import CATALOGO_YAML

# Solo se ofrecen los servicios listos para vender (CREATHOR_SERVICIOS="*" muestra todos).
DISPONIBLES_POR_DEFECTO = "app-android,desarrollo-medida"


@dataclass(frozen=True, slots=True)
class Servicio:
    id: str
    nombre: str
    descripcion: str
    categoria: str
    precio_base_cop: int
    semanas_estimadas: int
    casos_de_uso: tuple[str, ...]

    def a_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "nombre": self.nombre,
            "descripcion": self.descripcion,
            "categoria": self.categoria,
            "precio_base_cop": self.precio_base_cop,
            "semanas_estimadas": self.semanas_estimadas,
            "casos_de_uso": list(self.casos_de_uso),
        }


def cargar(ruta: Path = CATALOGO_YAML) -> list[Servicio]:
    crudo = yaml.safe_load(ruta.read_text(encoding="utf-8"))
    permitidos = os.environ.get("CREATHOR_SERVICIOS", DISPONIBLES_POR_DEFECTO)
    ids = None if permitidos.strip() == "*" else {p.strip() for p in permitidos.split(",")}
    return [
        Servicio(
            id=s["id"],
            nombre=s["nombre"],
            descripcion=s["descripcion"],
            categoria=s["categoria"],
            precio_base_cop=int(s["precio_base_cop"]),
            semanas_estimadas=int(s["semanas_estimadas"]),
            casos_de_uso=tuple(s.get("casos_de_uso", [])),
        )
        for s in crudo["servicios"]
        if ids is None or s["id"] in ids
    ]


def buscar(servicios: list[Servicio], necesidad: str) -> list[Servicio]:
    """Ordena por coincidencias de palabras con nombre, descripción y casos de uso."""
    palabras = {p for p in _normalizar(necesidad).split() if len(p) > 2}
    if not palabras:
        return servicios

    def puntaje(s: Servicio) -> int:
        texto = _normalizar(" ".join((s.nombre, s.descripcion, *s.casos_de_uso)))
        return sum(1 for p in palabras if p in texto)

    ordenados = sorted(servicios, key=puntaje, reverse=True)
    con_coincidencia = [s for s in ordenados if puntaje(s) > 0]
    return con_coincidencia or ordenados


def _normalizar(texto: str) -> str:
    sin_tildes = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return sin_tildes.lower()
