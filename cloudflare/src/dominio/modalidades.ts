// Cómo puede ser la reunión. El cliente elige; en persona solo si está en Villagarzón o Mocoa.
// Fuente única: la usan la asesora, /agendar (vía API), los avisos y el panel.

export interface InfoModalidad {
  /** Nombre corto en botones y listas. */
  nombre: string;
  /** Aclaración bajo el nombre. */
  detalle: string;
  /** Para frases: «Reunión {frase}». */
  frase: string;
  presencial?: boolean;
}

export const MODALIDADES_INFO = {
  videollamada: { nombre: "Videollamada", detalle: "Google Meet, Zoom u otra", frase: "por videollamada" },
  llamada: { nombre: "Llamada", detalle: "Por WhatsApp o teléfono", frase: "por llamada" },
  whatsapp: { nombre: "Chat por WhatsApp", detalle: "Si prefieres escribir", frase: "por chat de WhatsApp" },
  presencial_villagarzon: { nombre: "En Villagarzón", detalle: "Nos vemos en persona", frase: "en persona en Villagarzón", presencial: true },
  presencial_mocoa: { nombre: "En Mocoa", detalle: "Nos vemos en persona", frase: "en persona en Mocoa", presencial: true },
  otro: { nombre: "Otro medio", detalle: "Cuéntanos cuál prefieres", frase: "por el medio que elegiste" },
} as const satisfies Record<string, InfoModalidad>;

export type Modalidad = keyof typeof MODALIDADES_INFO;
export const MODALIDADES = Object.keys(MODALIDADES_INFO) as Modalidad[];
export const MODALIDAD_POR_DEFECTO: Modalidad = "videollamada";

export const esModalidad = (v: unknown): v is Modalidad => typeof v === "string" && v in MODALIDADES_INFO;

/** «por videollamada», «en persona en Mocoa» o, si eligió otro medio, «por Telegram». */
export function fraseModalidad(m: string, preferencia = ""): string {
  if (m === "otro" && preferencia.trim()) return `por ${preferencia.trim().slice(0, 60)}`;
  return esModalidad(m) ? MODALIDADES_INFO[m].frase : m.replace(/_/g, " ");
}

/** Para la asesora con IA: cuándo ofrecer cada medio. */
export const GUIA_MODALIDADES =
  "Pregunta cómo prefiere reunirse: videollamada (Google Meet u otra), llamada, chat por WhatsApp u otro medio que él diga (modalidad «otro» y anótalo en «preferencia»). En persona solo si está en Villagarzón o Mocoa (Putumayo).";
