// Proyecto en curso: hitos con su estado y novedades que el cliente ve en su portal.

export const ESTADOS_HITO = ["pendiente", "en_curso", "listo"] as const;
export type EstadoHito = (typeof ESTADOS_HITO)[number];
export const ESTADOS_PROYECTO = ["activo", "pausado", "terminado"] as const;
export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number];

export interface HitoProyecto {
  nombre: string;
  estado: EstadoHito;
  listo_en?: string;
}

export interface Novedad {
  texto: string;
  en: string;
}

export interface Proyecto {
  id: string;
  lead_id: string;
  propuesta_id: string | null;
  enlace: string;
  nombre: string;
  estado: EstadoProyecto;
  hitos: HitoProyecto[];
  novedades: Novedad[];
  creado_en: string;
  actualizado_en: string;
}

export const MAX_NOVEDADES = 100;

export function avance(hitos: HitoProyecto[]): number {
  if (!hitos.length) return 0;
  const puntos = hitos.reduce((t, h) => t + (h.estado === "listo" ? 1 : h.estado === "en_curso" ? 0.5 : 0), 0);
  return Math.round((puntos / hitos.length) * 100);
}

/** Cambia el estado de un hito; al marcarlo listo guarda la fecha y arranca el siguiente. */
export function marcarHito(hitos: HitoProyecto[], i: number, estado: EstadoHito, ahora = new Date()): HitoProyecto[] {
  return hitos.map((h, j) => {
    if (j === i + 1 && estado === "listo" && h.estado === "pendiente") return { ...h, estado: "en_curso" };
    if (j !== i) return h;
    const { listo_en: _fecha, ...resto } = h;
    return estado === "listo" ? { ...resto, estado, listo_en: h.listo_en ?? ahora.toISOString() } : { ...resto, estado };
  });
}

export function publicarNovedad(novedades: Novedad[], texto: string, ahora = new Date()): Novedad[] {
  return [{ texto: texto.trim().slice(0, 1500), en: ahora.toISOString() }, ...novedades].slice(0, MAX_NOVEDADES);
}
