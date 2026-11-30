"""Convierte eventos en mensajes legibles para el ingeniero (sin I/O)."""

from collections.abc import Callable
from typing import Any

from comun.eventos import Evento, TipoEvento


def _cop(valor: Any) -> str:
    return f"${int(valor):,}".replace(",", ".")


def _lead_calificado(e: Evento) -> str:
    d = e.datos
    icono = "🔥" if d.get("prioridad") == "alta" else "✅"
    lineas = [
        f"{icono} Lead calificado ({d.get('prioridad', 'normal')}) · {e.lead_id}",
        f"Nombre: {d.get('nombre', '-')} · Tel: {d.get('telefono') or '-'}",
        f"Negocio: {d.get('negocio') or '-'}",
        f"Necesidad: {d.get('necesidad') or '-'}",
        f"Puntaje: {d.get('puntaje', 0)}/100",
    ]
    if d.get("motivo"):
        lineas.append(f"Motivo de escalamiento: {d['motivo']}")
    return "\n".join(lineas)


def _cotizacion(e: Evento) -> str:
    d = e.datos
    lineas = [
        f"💰 Cotización {d.get('cotizacion_id', '')} · {e.lead_id}",
        f"{d.get('servicio_nombre', d.get('servicio', ''))}: "
        f"{_cop(d.get('precio_min_cop', 0))} – {_cop(d.get('precio_max_cop', 0))} COP",
        f"Tiempo estimado: {d.get('semanas', '?')} semanas",
        *(f"· {r}" for r in d.get("reglas_aplicadas", [])),
    ]
    if d.get("requiere_revision_humana"):
        lineas.append("⚠️ Requiere tu revisión antes de confirmar")
    return "\n".join(lineas)


def _cita(e: Evento) -> str:
    d = e.datos
    return f"📅 Cita agendada · {e.lead_id}\n{d.get('inicio', '')} · {d.get('modalidad', '')}"


def _cita_cancelada(e: Evento) -> str:
    return f"❌ Cita cancelada · {e.lead_id}\n{e.datos.get('inicio', '')}"


FORMATOS: dict[TipoEvento, Callable[[Evento], str]] = {
    TipoEvento.LEAD_CALIFICADO: _lead_calificado,
    TipoEvento.COTIZACION_GENERADA: _cotizacion,
    TipoEvento.CITA_AGENDADA: _cita,
    TipoEvento.CITA_CANCELADA: _cita_cancelada,
}


def formatear(evento: Evento) -> str | None:
    """Mensaje para el evento, o ``None`` si este tipo no se notifica."""
    formato = FORMATOS.get(evento.tipo)
    return formato(evento) if formato else None
