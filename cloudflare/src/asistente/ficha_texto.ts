// La ficha de un cliente en un mensaje de Telegram: lo que necesitas saber antes de escribirle o reunirte.
import { fraseModalidad } from "../dominio/modalidades";
import type { Ficha } from "../datos/bandeja";
import { etiquetaEspacio } from "../dominio/fechas";
import { formatearCop } from "../dominio/texto";

const ETAPA: Record<string, string> = {
  nuevo: "nuevo", cotizado: "cotizado", cita_pendiente: "cita por confirmar", cita_agendada: "con cita",
  escalado: "pidió hablar contigo", negociacion: "en negociación", ganado: "ganado", perdido: "perdido",
};

const corto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** Ruta del panel a la ficha (el ancla la abre directamente). */
export const enlaceFicha = (sitio: string, leadId: string) => `${sitio}/admin/#/clientes/${encodeURIComponent(leadId)}`;

export function textoFicha(f: Ficha, sitio: string, ahora = new Date()): string {
  const l = f.lead;
  const lineas = [`👤 ${l.nombre} · ${ETAPA[l.etapa] ?? l.etapa} · ${l.puntaje}/100`, `   ${l.id} · ${l.canal}${l.telefono ? ` · ${l.telefono}` : ""}`];
  if (l.negocio) lineas.push(`🏢 ${corto(l.negocio, 120)}`);
  if (l.necesidad) lineas.push(`🎯 ${corto(l.necesidad, 240)}`);
  const perfil = [
    l.presupuesto_cop ? `presupuesto ${formatearCop(l.presupuesto_cop)}` : "",
    l.urgencia === "alta" ? "urgente" : "",
    l.es_decisor ? "decide" : "",
  ].filter(Boolean);
  if (perfil.length) lineas.push(`💰 ${perfil.join(" · ")}`);
  const u = l.ultima_cotizacion;
  const c = f.cotizaciones[0] ?? (u.precio_min_cop ? { servicio_nombre: String(u.servicio_nombre ?? u.servicio), precio_min_cop: u.precio_min_cop, precio_max_cop: u.precio_max_cop, semanas: u.semanas } : null);
  if (c) lineas.push(`🧾 ${c.servicio_nombre}: ${formatearCop(c.precio_min_cop)} a ${formatearCop(c.precio_max_cop)}${c.semanas ? ` · ${String(c.semanas)} semanas` : ""}`);
  const cita = f.citas.find((x) => x.estado === "agendada" && new Date(x.inicio) >= ahora);
  if (cita) lineas.push(`📅 ${etiquetaEspacio(new Date(cita.inicio))} · ${fraseModalidad(cita.modalidad, cita.notas)}`);
  for (const n of f.notas.slice(0, 3)) lineas.push(`📝 ${corto(n.texto, 160)}`);
  const dijo = f.conversacion.filter((x) => x.de === "cliente" && x.texto.length > 3).slice(-4);
  if (dijo.length) {
    lineas.push("", "💬 Lo que te contó:");
    for (const d of dijo) lineas.push(`   «${corto(d.texto, 160)}»`);
  }
  lineas.push("", `Ficha: ${enlaceFicha(sitio, l.id)}`);
  return lineas.join("\n");
}
