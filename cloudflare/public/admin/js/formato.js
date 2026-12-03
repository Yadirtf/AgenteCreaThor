// Formatos para mostrar: dinero, tiempos relativos, etapas y canales.

export const ETAPAS = [
  ["nuevo", "Nuevo"],
  ["cotizado", "Cotizado"],
  ["cita_pendiente", "Cita pendiente"],
  ["cita_agendada", "Cita agendada"],
  ["escalado", "Quiere hablarte"],
  ["negociacion", "Negociación"],
  ["ganado", "Ganado"],
  ["perdido", "Perdido"],
];
const NOMBRE_ETAPA = Object.fromEntries(ETAPAS);
export const nombreEtapa = (e) => NOMBRE_ETAPA[e] ?? e;
export const colorEtapa = (e) => `var(--e-${e}, var(--tinta-3))`;

const CANALES = { web: "Sitio web", whatsapp: "WhatsApp", telegram: "Telegram", consola: "Consola" };
export const nombreCanal = (c) => CANALES[c] ?? c;

export const pesos = (n) => "$" + Math.trunc(Number(n) || 0).toLocaleString("es-CO");

/** «$4,8 M» para listas compactas. */
export function pesosCorto(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return `$${(v / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)} mil`;
  return pesos(v);
}

const ZONA = "America/Bogota";
const formatoFecha = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, day: "numeric", month: "short" });
const formatoHora = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit" });
const formatoCompleto = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
const formatoDia = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" });
const formatoMes = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, month: "short" });
const formatoNumDia = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, day: "numeric" });

export const fechaCorta = (iso) => formatoFecha.format(new Date(iso));
export const hora = (iso) => formatoHora.format(new Date(iso));
export const fechaCompleta = (iso) => formatoCompleto.format(new Date(iso));
export const dia = (iso) => formatoDia.format(new Date(iso));
export const mes = (iso) => formatoMes.format(new Date(iso)).replace(".", "");
export const numeroDia = (iso) => formatoNumDia.format(new Date(iso));

/** «ahora», «hace 5 min», «hace 3 h», «ayer», «12 nov». */
export function haceCuanto(iso, ahora = Date.now()) {
  const s = (ahora - new Date(iso).getTime()) / 1000;
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 172800) return "ayer";
  return fechaCorta(iso);
}

export function iniciales(nombre) {
  const partes = String(nombre || "?").trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "?") + (partes[1]?.[0] ?? "")).toUpperCase();
}

/** Solo dígitos, con indicativo de Colombia si es un celular de 10 dígitos. */
export function numeroWhatsapp(telefono) {
  const d = String(telefono || "").replace(/\D/g, "");
  if (!d) return "";
  return d.length === 10 && d.startsWith("3") ? `57${d}` : d;
}

// Medio de una reunión. Debe coincidir con src/dominio/modalidades.ts.
const MEDIOS = {
  videollamada: "Videollamada",
  llamada: "Llamada",
  whatsapp: "Chat por WhatsApp",
  presencial_villagarzon: "En persona · Villagarzón",
  presencial_mocoa: "En persona · Mocoa",
  otro: "Otro medio",
};
export function medioCita(c) {
  if (c.modalidad === "otro" && c.notas) return `Por ${c.notas}`;
  return MEDIOS[c.modalidad] ?? String(c.modalidad || "").replace(/_/g, " ");
}
