// Postventa: lo que el cliente puede pedir desde su portal y su reseña al terminar.

export const TIPOS_SOLICITUD = { fallo: "Algo no funciona", cambio: "Quiero un cambio", duda: "Tengo una duda" } as const;
export type TipoSolicitud = keyof typeof TIPOS_SOLICITUD;
export const ESTADOS_SOLICITUD = { abierta: "Recibida", en_curso: "En revisión", resuelta: "Resuelta" } as const;
export type EstadoSolicitud = keyof typeof ESTADOS_SOLICITUD;

export interface Solicitud {
  id: string;
  proyecto_id: string;
  lead_id: string;
  tipo: TipoSolicitud;
  texto: string;
  urgente: boolean;
  estado: EstadoSolicitud;
  respuesta: string;
  creada_en: string;
  actualizada_en: string;
}

export interface Resena {
  proyecto_id: string;
  lead_id: string;
  estrellas: number;
  texto: string;
  autor: string;
  negocio: string;
  permite_publicar: boolean;
  publicada: boolean;
  creada_en: string;
}

export const esTipo = (v: unknown): v is TipoSolicitud => typeof v === "string" && v in TIPOS_SOLICITUD;
export const esEstadoSolicitud = (v: unknown): v is EstadoSolicitud => typeof v === "string" && v in ESTADOS_SOLICITUD;

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\r\n/g, "\n").slice(0, max) : "");

/** Lo que llega del formulario del portal, validado. Un texto devuelto es el error para el cliente. */
export function leerSolicitud(f: FormData): Pick<Solicitud, "tipo" | "texto" | "urgente"> | string {
  const tipo = f.get("tipo");
  const detalle = texto(f.get("texto"), 2000);
  if (!esTipo(tipo)) return "Elige qué necesitas.";
  if (detalle.length < 10) return "Cuéntanos un poco más (al menos 10 caracteres).";
  return { tipo, texto: detalle, urgente: f.get("urgente") === "si" };
}

export function leerResena(f: FormData): Pick<Resena, "estrellas" | "texto" | "autor" | "negocio" | "permite_publicar"> | string {
  const estrellas = Number(f.get("estrellas"));
  const opinion = texto(f.get("texto"), 800);
  const autor = texto(f.get("autor"), 60);
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) return "Elige de 1 a 5 estrellas.";
  if (opinion.length < 10) return "Cuéntanos un poco más (al menos 10 caracteres).";
  if (!autor) return "Escribe tu nombre.";
  return { estrellas, texto: opinion, autor, negocio: texto(f.get("negocio"), 80), permite_publicar: f.get("publicar") === "si" };
}
