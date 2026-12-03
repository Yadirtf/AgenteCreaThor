// Propuesta formal: lo que se le ofrece al cliente por escrito, con alcance, hitos y pagos.

export const ESTADOS_PROPUESTA = ["borrador", "enviada", "aceptada", "rechazada"] as const;
export type EstadoPropuesta = (typeof ESTADOS_PROPUESTA)[number];

export interface Hito {
  nombre: string;
  semanas: number;
  /** Porcentaje del valor que se paga al cumplir el hito (todos suman 100). */
  pago_pct: number;
}

export interface Propuesta {
  id: string;
  lead_id: string;
  enlace: string;
  titulo: string;
  resumen: string;
  alcance: string[];
  hitos: Hito[];
  valor_cop: number;
  semanas: number;
  validez_dias: number;
  condiciones: string;
  estado: EstadoPropuesta;
  creada_en: string;
  enviada_en: string | null;
  vista_en: string | null;
  respondida_en: string | null;
}

export type DatosPropuesta = Pick<Propuesta, "titulo" | "resumen" | "alcance" | "hitos" | "valor_cop" | "validez_dias" | "condiciones">;

export const HITOS_POR_DEFECTO = (semanas: number): Hito[] => {
  const a = Math.max(1, Math.round(semanas * 0.25));
  const c = Math.max(1, Math.round(semanas * 0.15));
  return [
    { nombre: "Diseño y alcance detallado", semanas: a, pago_pct: 30 },
    { nombre: "Desarrollo y pruebas", semanas: Math.max(1, semanas - a - c), pago_pct: 40 },
    { nombre: "Entrega, publicación y capacitación", semanas: c, pago_pct: 30 },
  ];
};

export const CONDICIONES_POR_DEFECTO =
  "Los pagos se hacen al cumplir cada hito. Incluye 30 días de soporte después de la entrega. " +
  "Cambios de alcance se cotizan aparte antes de hacerlos. El código fuente queda a nombre del cliente.";

/** Valida lo que llega del panel. Devuelve los datos limpios o un mensaje de error. */
export function validarPropuesta(c: Record<string, unknown>): DatosPropuesta | string {
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const titulo = texto(c.titulo, 120);
  if (titulo.length < 3) return "Ponle un título a la propuesta";
  const valor = Math.trunc(Number(c.valor_cop));
  if (!Number.isFinite(valor) || valor < 100_000 || valor > 10_000_000_000) return "Revisa el valor de la propuesta";
  const alcance = (Array.isArray(c.alcance) ? c.alcance : []).map((x) => texto(x, 200)).filter(Boolean).slice(0, 30);
  if (!alcance.length) return "Agrega al menos un punto al alcance";
  const hitos: Hito[] = [];
  for (const h of (Array.isArray(c.hitos) ? c.hitos : []).slice(0, 12)) {
    const o = (h ?? {}) as Record<string, unknown>;
    const nombre = texto(o.nombre, 120);
    const semanas = Math.trunc(Number(o.semanas));
    const pago = Math.trunc(Number(o.pago_pct));
    if (!nombre || !(semanas >= 0 && semanas <= 104) || !(pago >= 0 && pago <= 100)) return "Revisa los hitos: nombre, semanas (0 a 104) y pago (0 a 100 %)";
    hitos.push({ nombre, semanas, pago_pct: pago });
  }
  if (!hitos.length) return "Agrega al menos un hito";
  if (hitos.reduce((t, h) => t + h.pago_pct, 0) !== 100) return "Los pagos de los hitos deben sumar 100 %";
  const validez = Math.trunc(Number(c.validez_dias ?? 15));
  return {
    titulo,
    resumen: texto(c.resumen, 1500),
    alcance,
    hitos,
    valor_cop: valor,
    validez_dias: validez >= 1 && validez <= 90 ? validez : 15,
    condiciones: texto(c.condiciones, 1500),
  };
}

export const semanasTotales = (hitos: Hito[]) => hitos.reduce((t, h) => t + h.semanas, 0);

/** ¿Sigue vigente? (cuenta desde que se envió). */
export function vigente(p: Pick<Propuesta, "enviada_en" | "validez_dias">, ahora = new Date()): boolean {
  if (!p.enviada_en) return true;
  return ahora.getTime() <= new Date(p.enviada_en).getTime() + p.validez_dias * 86_400_000;
}
