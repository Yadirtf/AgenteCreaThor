// Estado de una conversación (se guarda como JSON en D1 entre mensajes).

export type Paso =
  | "consentimiento" | "nombre" | "necesidad" | "servicio" | "pagos" | "usuarios" | "urgencia"
  | "presupuesto" | "decisor" | "telefono" | "cotizado" | "modalidad" | "modalidad_otra" | "horario" | "horario_libre" | "fin";

export interface MensajeLLM {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: unknown[];
  tool_call_id?: string;
}

/** Línea de la conversación tal como la vio el cliente (para el panel de administración). */
export interface Linea {
  /** «ingeniero»: respuesta escrita a mano desde el panel. */
  de: "cliente" | "agente" | "ingeniero";
  texto: string;
  /** Instante en milisegundos. */
  en: number;
}

const MAX_TRANSCRIPCION = 300;

export interface Sesion {
  id: string;
  paso: Paso;
  datos: Record<string, unknown>;
  /** Opciones del modo guiado: [etiqueta mostrada, valor interno], en orden. */
  opciones: [string, string][];
  /** Últimas opciones mostradas al cliente (para responder «2» en WhatsApp o Telegram). */
  mostradas: string[];
  historial: MensajeLLM[];
  /** Opcional: las sesiones guardadas antes del panel no la tienen. */
  transcripcion?: Linea[];
  /** Instante (ms) en que el ingeniero tomó el control; mientras exista, la asesora calla. */
  atendida?: number;
}

export function nuevaSesion(id: string = crypto.randomUUID().replace(/-/g, "")): Sesion {
  return { id, paso: "consentimiento", datos: {}, opciones: [], mostradas: [], historial: [], transcripcion: [] };
}

/** Anota un turno; conserva solo las últimas líneas para que la sesión no crezca sin límite. */
export function anotar(s: Sesion, entrada: string, respuestas: string[], ahora = Date.now()): void {
  const t = (s.transcripcion ??= []);
  if (entrada.trim()) t.push({ de: "cliente", texto: entrada.trim().slice(0, 1000), en: ahora });
  for (const r of respuestas) t.push({ de: "agente", texto: r, en: ahora });
  if (t.length > MAX_TRANSCRIPCION) t.splice(0, t.length - MAX_TRANSCRIPCION);
}

/** Mensaje del ingeniero escrito desde el panel. */
export function anotarIngeniero(s: Sesion, texto: string, ahora = Date.now()): Linea {
  const linea: Linea = { de: "ingeniero", texto: texto.trim().slice(0, 2000), en: ahora };
  (s.transcripcion ??= []).push(linea);
  if (s.transcripcion.length > MAX_TRANSCRIPCION) s.transcripcion.splice(0, s.transcripcion.length - MAX_TRANSCRIPCION);
  return linea;
}

/** Prefijo del id de sesión a partir del id del lead (W-<10 primeros caracteres>). */
export const prefijoSesion = (lead: string) => lead.replace(/^W-/, "");

export function leadId(s: Sesion): string {
  return `W-${s.id.slice(0, 10)}`;
}

/** Id estable por contacto de un canal (Telegram, WhatsApp): sin tabla de equivalencias. */
export async function idDeContacto(canal: string, contacto: string): Promise<string> {
  const huella = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${canal}:${contacto}`));
  return [...new Uint8Array(huella)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
