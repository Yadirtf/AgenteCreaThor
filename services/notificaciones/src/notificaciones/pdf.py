"""PDF de la cotización orientativa (se adjunta al aviso del ingeniero)."""

from datetime import datetime
from typing import Any

from fpdf import FPDF

from comun.eventos import Evento

_REEMPLAZOS = {"–": "-", "—": "-", "≥": ">=", "≤": "<=", "“": '"', "”": '"', "’": "'"}


def _linea(pdf: FPDF, alto: int, texto: str) -> None:
    pdf.cell(0, alto, _latin1(texto), new_x="LMARGIN", new_y="NEXT")


def _latin1(texto: str) -> str:
    """Las fuentes base del PDF solo tienen latin-1: se reemplazan símbolos fuera de él."""
    for original, reemplazo in _REEMPLAZOS.items():
        texto = texto.replace(original, reemplazo)
    return texto.encode("latin-1", "replace").decode("latin-1")


def _cop(valor: Any) -> str:
    return f"${int(valor):,}".replace(",", ".")


def generar_pdf(evento: Evento, ahora: datetime | None = None) -> bytes:
    d = evento.datos
    fecha = (ahora or evento.ocurrido_en).strftime("%Y-%m-%d %H:%M UTC")
    pdf = FPDF()
    pdf.set_title(_latin1(f"Cotización {d.get('cotizacion_id', '')}"))
    pdf.set_author("Ing. Yadir")
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 18)
    _linea(pdf, 12, "Cotización orientativa")
    pdf.set_font("Helvetica", size=10)
    _linea(pdf, 6, f"N.° {d.get('cotizacion_id', '-')} · Cliente {evento.lead_id}")
    _linea(pdf, 6, f"Fecha: {fecha}")
    pdf.ln(6)
    pdf.set_font("Helvetica", "B", 13)
    _linea(pdf, 8, str(d.get("servicio_nombre", d.get("servicio", ""))))
    pdf.set_font("Helvetica", size=12)
    rango = f"Entre {_cop(d.get('precio_min_cop', 0))} y {_cop(d.get('precio_max_cop', 0))} COP"
    _linea(pdf, 8, rango)
    _linea(pdf, 8, f"Tiempo estimado: {d.get('semanas', '?')} semanas")
    pdf.ln(4)
    pdf.set_font("Helvetica", "B", 12)
    _linea(pdf, 8, "Cómo se calculó (reglas aplicadas)")
    pdf.set_font("Helvetica", size=10)
    reglas = d.get("reglas_aplicadas") or ["Precio base del catálogo, sin recargos."]
    for regla in reglas:
        pdf.multi_cell(0, 6, _latin1(f"- {regla}"), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(6)
    pdf.set_font("Helvetica", "I", 9)
    pdf.multi_cell(
        0,
        5,
        _latin1(
            "Valor de referencia calculado por un motor de reglas. El precio final, el alcance y "
            "las fechas se confirman con el ingeniero en la reunión."
        ),
    )
    return bytes(pdf.output())
