"""Conversión Lead ↔ JSON para persistencia."""

from dataclasses import asdict
from datetime import datetime
from typing import Any

from crm.dominio import Etapa, Lead


def a_json(lead: Lead) -> dict[str, Any]:
    datos = asdict(lead)
    datos["etapa"] = lead.etapa.value
    datos["creado_en"] = lead.creado_en.isoformat()
    datos["explicacion"] = list(lead.explicacion)
    return datos


def desde_json(datos: dict[str, Any]) -> Lead:
    return Lead(
        **{
            **datos,
            "etapa": Etapa(datos["etapa"]),
            "creado_en": datetime.fromisoformat(datos["creado_en"]),
            "explicacion": tuple(datos.get("explicacion", [])),
        }
    )
