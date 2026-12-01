// Eventos de dominio. Antes viajaban por Kafka; ahora por Cloudflare Queues (o waitUntil).
export type TipoEvento = "lead.calificado" | "cotizacion.generada" | "cita.agendada" | "cita.cancelada";

export interface Evento {
  evento_id: string;
  tipo: TipoEvento;
  lead_id: string;
  ocurrido_en: string;
  datos: Record<string, unknown>;
}

export function crearEvento(tipo: TipoEvento, leadId: string, datos: Record<string, unknown>): Evento {
  return { evento_id: crypto.randomUUID(), tipo, lead_id: leadId, ocurrido_en: new Date().toISOString(), datos };
}

/** Quien publica eventos. En el Worker: cola si existe, si no, procesamiento en segundo plano. */
export interface Publicador {
  publicar(evento: Evento): Promise<void>;
}
