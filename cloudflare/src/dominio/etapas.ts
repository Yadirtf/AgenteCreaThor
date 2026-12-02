// Embudo de ventas: etapas que pone el agente y etapas que decide el ingeniero en el panel.

export const ETAPAS = ["nuevo", "cotizado", "cita_pendiente", "cita_agendada", "escalado", "negociacion", "ganado", "perdido"] as const;
export type Etapa = (typeof ETAPAS)[number];

/** Etapas que solo el ingeniero asigna: el agente no las sobrescribe. */
const CERRADAS: ReadonlySet<Etapa> = new Set(["negociacion", "ganado", "perdido"]);

export function esEtapa(valor: unknown): valor is Etapa {
  return typeof valor === "string" && (ETAPAS as readonly string[]).includes(valor);
}

/**
 * Etapa resultante cuando el agente detecta un avance. Un lead en negociación o ganado no
 * retrocede por una nueva conversación; uno perdido que vuelve y agenda, sí se reactiva.
 */
export function avanzar(actual: Etapa, propuesta: Etapa): Etapa {
  if (actual === "perdido") return propuesta;
  return CERRADAS.has(actual) ? actual : propuesta;
}
