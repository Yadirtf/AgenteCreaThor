"""PDF de la cotización orientativa con la marca CreaThor (azul marino + dorado).

Se adjunta al aviso por Telegram y está redactado para poder reenviarse tal cual al cliente.
"""

from datetime import datetime
from pathlib import Path
from typing import Any

from fpdf import FPDF

from comun.eventos import Evento
from notificaciones.fechas import fecha_larga, fecha_y_hora

MARINO = (10, 22, 51)
MARINO_SUAVE = (23, 48, 111)
ORO = (242, 178, 58)
ORO_OSCURO = (217, 149, 29)
TINTA = (13, 26, 58)
TINTA_SUAVE = (74, 86, 117)
FONDO_SUAVE = (244, 246, 251)
BORDE = (225, 230, 240)
BLANCO = (255, 255, 255)

_EMBLEMA = Path(__file__).parent / "recursos" / "emblema.png"
_REEMPLAZOS = {"–": "-", "—": "-", "≥": ">=", "≤": "<=", "“": '"', "”": '"', "’": "'", "→": "->"}
_PASOS = (
    "Agendamos una reunión corta (virtual o presencial) para conocer tu proyecto a fondo.",
    "Confirmamos juntos el alcance, las funcionalidades y las fechas de entrega.",
    "Te enviamos la propuesta formal con el valor final y el plan de trabajo.",
)


def _latin1(texto: str) -> str:
    """Las fuentes base del PDF solo tienen latin-1: se reemplazan símbolos fuera de él."""
    for original, reemplazo in _REEMPLAZOS.items():
        texto = texto.replace(original, reemplazo)
    return texto.encode("latin-1", "replace").decode("latin-1")


def _cop(valor: Any) -> str:
    return f"${int(valor):,}".replace(",", ".")


def _semanas(valor: Any) -> str:
    try:
        n = int(valor)
    except (TypeError, ValueError):
        return "por definir"
    return "1 semana" if n == 1 else f"{n} semanas"


class _Documento(FPDF):
    def __init__(self, pie: str) -> None:
        super().__init__(format="A4")
        self._pie = pie
        self.set_margins(18, 18, 18)
        self.set_auto_page_break(auto=True, margin=24)

    def texto(self, alto: float, contenido: str, **kw: Any) -> None:
        self.multi_cell(0, alto, _latin1(contenido), new_x="LMARGIN", new_y="NEXT", **kw)

    def footer(self) -> None:
        self.set_y(-16)
        self.set_draw_color(*ORO)
        self.set_line_width(0.4)
        self.line(18, self.get_y(), self.w - 18, self.get_y())
        self.set_font("Helvetica", size=8)
        self.set_text_color(*TINTA_SUAVE)
        self.cell(0, 8, _latin1(self._pie), align="L")
        self.set_x(18)
        self.cell(0, 8, f"Página {self.page_no()} de {{nb}}", align="R")


def _encabezado(pdf: _Documento, numero: str, emitida: str) -> None:
    pdf.set_fill_color(*MARINO)
    pdf.rect(0, 0, pdf.w, 40, style="F")
    pdf.set_fill_color(*ORO)
    pdf.rect(0, 40, pdf.w, 1.6, style="F")
    x = 18
    if _EMBLEMA.exists():
        pdf.image(str(_EMBLEMA), x=x, y=9, w=22, h=22)
        x += 27
    pdf.set_xy(x, 12)
    pdf.set_font("Helvetica", "B", 22)
    pdf.set_text_color(*BLANCO)
    pdf.cell(pdf.get_string_width("Crea"), 10, "Crea")
    pdf.set_text_color(*ORO)
    pdf.cell(0, 10, "Thor", new_x="LMARGIN", new_y="NEXT")
    pdf.set_xy(x, 23)
    pdf.set_font("Helvetica", size=9)
    pdf.set_text_color(200, 208, 228)
    pdf.cell(0, 5, _latin1("Ingeniería de software segura"))
    pdf.set_xy(pdf.w - 88, 11)
    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(*ORO)
    pdf.cell(70, 7, _latin1("COTIZACIÓN"), align="R", new_x="LEFT", new_y="NEXT")
    pdf.set_font("Helvetica", size=9)
    pdf.set_text_color(*BLANCO)
    pdf.cell(70, 5, _latin1(f"N.° {numero}"), align="R", new_x="LEFT", new_y="NEXT")
    pdf.cell(70, 5, _latin1(emitida), align="R")
    pdf.set_y(50)


def _titulo(pdf: _Documento, texto: str) -> None:
    pdf.ln(4)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(*MARINO)
    pdf.cell(0, 7, _latin1(texto), new_x="LMARGIN", new_y="NEXT")
    pdf.set_draw_color(*ORO)
    pdf.set_line_width(0.6)
    pdf.line(18, pdf.get_y(), 36, pdf.get_y())
    pdf.ln(3)
    pdf.set_text_color(*TINTA)


def _resumen(pdf: _Documento, d: dict[str, Any]) -> None:
    y, ancho = pdf.get_y(), pdf.w - 36
    pdf.set_fill_color(*FONDO_SUAVE)
    pdf.set_draw_color(*BORDE)
    pdf.set_line_width(0.3)
    pdf.rect(18, y, ancho, 34, style="DF")
    pdf.set_fill_color(*ORO)
    pdf.rect(18, y, 1.8, 34, style="F")
    servicio = str(d.get("servicio_nombre") or d.get("servicio") or "Desarrollo a la medida")
    rango = f"{_cop(d.get('precio_min_cop', 0))} a {_cop(d.get('precio_max_cop', 0))}"
    columnas = (
        ("SERVICIO", servicio),
        ("INVERSIÓN ESTIMADA", rango),
        ("TIEMPO ESTIMADO", _semanas(d.get("semanas"))),
    )
    col = (ancho - 8) / 3
    for i, (etiqueta, valor) in enumerate(columnas):
        x = 24 + i * col
        pdf.set_xy(x, y + 7)
        pdf.set_font("Helvetica", "B", 7.5)
        pdf.set_text_color(*TINTA_SUAVE)
        pdf.cell(col - 4, 5, _latin1(etiqueta), new_x="LEFT", new_y="NEXT")
        pdf.set_font("Helvetica", "B", 12 if i else 11)
        pdf.set_text_color(*(ORO_OSCURO if i == 1 else MARINO))
        pdf.multi_cell(col - 4, 6, _latin1(valor), align="L", new_x="LEFT", new_y="NEXT")
        if i == 1:
            pdf.set_font("Helvetica", size=8)
            pdf.set_text_color(*TINTA_SUAVE)
            pdf.cell(col - 4, 4, "pesos colombianos (COP)")
    pdf.set_xy(18, y + 40)


def generar_pdf(evento: Evento, ahora: datetime | None = None) -> bytes:
    d = evento.datos
    momento = ahora or evento.ocurrido_en
    numero = str(d.get("cotizacion_id") or "-")
    pdf = _Documento(f"CreaThor · Cotización {numero} · {fecha_larga(momento)}")
    pdf.set_title(_latin1(f"Cotización {numero} · CreaThor"))
    pdf.set_author("CreaThor")
    pdf.add_page()
    _encabezado(pdf, numero, fecha_larga(momento))

    pdf.set_font("Helvetica", size=8.5)
    pdf.set_text_color(*TINTA_SUAVE)
    pdf.texto(5, f"Emitida el {fecha_y_hora(momento)} · Referencia del cliente: {evento.lead_id}")
    pdf.ln(4)
    pdf.set_font("Helvetica", "B", 14)
    pdf.set_text_color(*MARINO)
    pdf.texto(8, "¡Hola! Gracias por confiar en CreaThor.")
    pdf.set_font("Helvetica", size=10.5)
    pdf.set_text_color(*TINTA)
    pdf.texto(
        5.6,
        "Con base en lo que nos contaste sobre tu proyecto, preparamos esta cotización "
        "orientativa para que tengas una idea clara de la inversión y del tiempo que tomaría "
        "hacerlo realidad. Aquí te explicamos, punto por punto, cómo llegamos a este valor.",
    )
    pdf.ln(5)
    _resumen(pdf, d)

    _titulo(pdf, "¿Cómo calculamos este valor?")
    pdf.set_font("Helvetica", size=10)
    reglas = d.get("reglas_aplicadas") or ["Precio base del catálogo, sin ajustes adicionales."]
    for regla in reglas:
        pdf.set_fill_color(*ORO)
        pdf.ellipse(19, pdf.get_y() + 1.9, 1.8, 1.8, style="F")
        pdf.set_x(24)
        pdf.set_text_color(*TINTA)
        pdf.multi_cell(0, 5.6, _latin1(str(regla)), new_x="LMARGIN", new_y="NEXT")
        pdf.ln(0.8)
    if d.get("requiere_revision_humana"):
        pdf.ln(1)
        pdf.set_font("Helvetica", "I", 9.5)
        pdf.set_text_color(*MARINO_SUAVE)
        pdf.texto(
            5.2,
            "Por las características de tu proyecto, uno de nuestros ingenieros revisará "
            "personalmente esta estimación antes de confirmarla.",
        )

    _titulo(pdf, "Próximos pasos")
    for i, paso in enumerate(_PASOS, start=1):
        pdf.set_font("Helvetica", "B", 10)
        pdf.set_text_color(*ORO_OSCURO)
        pdf.cell(7, 5.6, f"{i}.")
        pdf.set_font("Helvetica", size=10)
        pdf.set_text_color(*TINTA)
        pdf.multi_cell(0, 5.6, _latin1(paso), new_x="LMARGIN", new_y="NEXT")
        pdf.ln(0.8)

    pdf.ln(5)
    pdf.set_font("Helvetica", size=10.5)
    pdf.set_text_color(*TINTA)
    pdf.texto(5.6, "Será un gusto acompañarte en este proyecto. ¡Hablemos pronto!")
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.set_text_color(*MARINO)
    pdf.texto(6, "Equipo CreaThor")

    pdf.ln(6)
    pdf.set_font("Helvetica", "I", 8.5)
    pdf.set_text_color(*TINTA_SUAVE)
    pdf.texto(
        4.6,
        "Nota: este es un valor de referencia calculado a partir de la información compartida "
        "en la conversación. El precio final, el alcance y las fechas se confirman en la "
        "reunión con el equipo. Este documento no es una factura ni una cuenta de cobro.",
    )
    return bytes(pdf.output())
