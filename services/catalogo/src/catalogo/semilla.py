"""Lee los servicios iniciales desde datos/servicios.yaml."""

from pathlib import Path

import yaml

from catalogo.dominio import Servicio

RUTA_SEMILLA = Path(__file__).parent / "datos" / "servicios.yaml"


def cargar_semilla(ruta: Path = RUTA_SEMILLA) -> list[Servicio]:
    crudo = yaml.safe_load(ruta.read_text(encoding="utf-8"))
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
    ]
