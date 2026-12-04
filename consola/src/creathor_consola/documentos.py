"""Guarda la cotización como archivo Markdown para enviarla o imprimirla."""

from datetime import datetime
from pathlib import Path
from typing import Any

from creathor_consola.agenda import ZONA

SIN_RECARGOS = "- Precio base, sin recargos"


def guardar_cotizacion(carpeta: Path, cliente: str, cot: dict[str, Any]) -> Path:
    ahora = datetime.now(ZONA)
    ruta = carpeta / f"COT-{ahora:%Y%m%d-%H%M%S}.md"
    reglas = "\n".join(
        f"- **{p['regla']}** (ciclo {p['ciclo']}): {p['explicacion']}" for p in cot["traza"]
    )
    avisos = "\n".join(f"- {a}" for a in cot["advertencias"]) or "- Ninguna"
    ruta.write_text(
        f"# Cotización CreaThor · {ruta.stem}\n\n"
        f"- Cliente: {cliente}\n"
        f"- Fecha: {ahora:%Y-%m-%d %H:%M} (hora de Bogotá)\n"
        f"- Servicio: {cot['servicio']}\n"
        f"- Rango orientativo: ${cot['precio_min_cop']:,} a ${cot['precio_max_cop']:,} COP\n"
        f"- Tiempo estimado: {cot['semanas']} semanas\n"
        f"- Revisión humana: {'sí' if cot['requiere_revision_humana'] else 'no'}\n\n"
        f"## Por qué este precio (reglas del sistema experto)\n\n{reglas or SIN_RECARGOS}\n\n"
        f"## Advertencias\n\n{avisos}\n\n"
        "_Precio orientativo. El valor final se confirma en la reunión con el ingeniero._\n",
        encoding="utf-8",
    )
    return ruta
