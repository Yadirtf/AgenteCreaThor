"""Rutas a la base de conocimiento (la misma del repo) y a los datos locales."""

import os
from pathlib import Path

RAIZ_REPO = Path(__file__).resolve().parents[3]
SERVICIOS = RAIZ_REPO / "services"

CATALOGO_YAML = SERVICIOS / "catalogo/src/catalogo/datos/servicios.yaml"
REGLAS_PRECIO = SERVICIOS / "cotizador/src/cotizador/conocimiento/reglas_precio.yaml"
REGLAS_CALIFICACION = SERVICIOS / "crm/src/crm/conocimiento/reglas_calificacion.yaml"


def carpeta_datos() -> Path:
    """Donde se guardan citas y cotizaciones. Se puede cambiar con CREATHOR_DATOS."""
    ruta = Path(os.environ.get("CREATHOR_DATOS", Path.home() / "creathor-datos"))
    (ruta / "cotizaciones").mkdir(parents=True, exist_ok=True)
    return ruta
