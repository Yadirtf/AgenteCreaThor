// Convierte eventos en mensajes legibles para el ingeniero (sin I/O).
import type { Evento } from "../dominio/eventos";
import { formatearCop } from "../dominio/texto";

type D = Record<string, unknown>;

function leadCalificado(e: Evento): string {
  const d = e.datos as D;
  const lineas = [
    `${d.prioridad === "alta" ? "🔥" : "✅"} Lead calificado (${String(d.prioridad ?? "normal")}) · ${e.lead_id}`,
    `Nombre: ${String(d.nombre ?? "-")} · Tel: ${String(d.telefono || "-")}`,
    `Negocio: ${String(d.negocio || "-")}`,
    `Necesidad: ${String(d.necesidad || "-")}`,
    `Puntaje: ${String(d.puntaje ?? 0)}/100`,
  ];
  if (d.motivo) lineas.push(`Motivo de escalamiento: ${String(d.motivo)}`);
  return lineas.join("\n");
}

function cotizacion(e: Evento): string {
  const d = e.datos as D;
  const reglas = Array.isArray(d.reglas_aplicadas) ? d.reglas_aplicadas.map((r) => `· ${String(r)}`) : [];
  const lineas = [
    `💰 Cotización ${String(d.cotizacion_id ?? "")} · ${e.lead_id}`,
    `${String(d.servicio_nombre ?? d.servicio ?? "")}: ${formatearCop(d.precio_min_cop)} – ${formatearCop(d.precio_max_cop)} COP`,
    `Tiempo estimado: ${String(d.semanas ?? "?")} semanas`,
    ...reglas,
  ];
  if (d.requiere_revision_humana) lineas.push("⚠️ Requiere tu revisión antes de confirmar");
  return lineas.join("\n");
}

const FORMATOS: Record<Evento["tipo"], (e: Evento) => string> = {
  "lead.calificado": leadCalificado,
  "cotizacion.generada": cotizacion,
  "cita.agendada": (e) => `📅 Cita agendada · ${e.lead_id}\n${String(e.datos.inicio ?? "")} · ${String(e.datos.como ?? e.datos.modalidad ?? "")}`,
  "cita.cancelada": (e) => `❌ Cita cancelada · ${e.lead_id}\n${String(e.datos.inicio ?? "")}`,
};

export function formatear(e: Evento): string | null {
  return FORMATOS[e.tipo]?.(e) ?? null;
}
