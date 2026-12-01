// Estado de una conversación (se guarda como JSON en D1 entre mensajes).

export type Paso =
  | "consentimiento" | "nombre" | "necesidad" | "servicio" | "pagos" | "usuarios" | "urgencia"
  | "presupuesto" | "decisor" | "telefono" | "cotizado" | "horario" | "horario_libre" | "fin";

export interface MensajeLLM {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: unknown[];
  tool_call_id?: string;
}

export interface Sesion {
  id: string;
  paso: Paso;
  datos: Record<string, unknown>;
  /** Opciones del modo guiado: [etiqueta mostrada, valor interno], en orden. */
  opciones: [string, string][];
  /** Últimas opciones mostradas al cliente (para responder «2» en WhatsApp o Telegram). */
  mostradas: string[];
  historial: MensajeLLM[];
}

export function nuevaSesion(id: string = crypto.randomUUID().replace(/-/g, "")): Sesion {
  return { id, paso: "consentimiento", datos: {}, opciones: [], mostradas: [], historial: [] };
}

export function leadId(s: Sesion): string {
  return `W-${s.id.slice(0, 10)}`;
}

/** Id estable por contacto de un canal (Telegram, WhatsApp): sin tabla de equivalencias. */
export async function idDeContacto(canal: string, contacto: string): Promise<string> {
  const huella = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${canal}:${contacto}`));
  return [...new Uint8Array(huella)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
