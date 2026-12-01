// Interpretación de lo que escribe el cliente (reglas simples, sin LLM).
import { normalizar } from "../dominio/texto";
import type { Sesion } from "./sesion";
import type { Respuesta } from "./respuesta";

const PALABRAS_HUMANO = ["humano", "persona", "asesor", "yadir", "ingeniero", "hablar con alguien"];
const STOPWORDS = new Set([
  "tengo", "quiero", "necesito", "para", "una", "unos", "unas", "como", "que", "mis",
  "con", "los", "las", "del", "por", "mas", "muy", "pero", "esta", "este", "negocio",
]);

export const pideHumano = (texto: string) => PALABRAS_HUMANO.some((p) => normalizar(texto).includes(p));

export const esSi = (texto: string) => /^(si|claro|acepto|autorizo|ok|dale)/.test(normalizar(texto));

/** Palabras útiles para buscar en el catálogo, de la más larga a la más corta. */
export function palabrasClave(texto: string): string[] {
  const palabras = new Set(normalizar(texto).split(" ").map((p) => p.replace(/^[.,;:!?¿¡]+|[.,;:!?¿¡]+$/g, "")));
  return [...palabras].filter((p) => p.length > 3 && !STOPWORDS.has(p)).sort((a, b) => b.length - a.length);
}

const PRESENTACION =
  /^(?:(?:hola|buenas tardes|buenas noches|buenos d[ií]as|buenas|hey|qu[eé] tal)[\s,.!¡]*)*(?:(?:me llamo|mi nombre es|yo soy|soy)\s+)?/i;

/** «Hola, me llamo Adrian» → «Adrian». Si no queda nada útil, devuelve el texto. */
export function extraerNombre(texto: string): string {
  const limpio = texto.trim().replace(/^[.!¡¿?]+|[.!¡¿?]+$/g, "");
  const resto = limpio.slice(PRESENTACION.exec(limpio)?.[0].length ?? 0);
  const nombre = (resto.replace(/^[ ,.!]+|[ ,.!]+$/g, "").split(",")[0]?.trim() || limpio).slice(0, 120);
  return nombre === nombre.toLowerCase() ? nombre.replace(/\p{L}+/gu, (p) => p[0]!.toUpperCase() + p.slice(1)) : nombre;
}

/** Muestra las etiquetas y recuerda el valor interno de cada una. */
export function ofrecer(sesion: Sesion, r: Respuesta, opciones: [string, string][]): Respuesta {
  sesion.opciones = opciones;
  return r.ofrecer(...opciones.map(([etiqueta]) => etiqueta));
}

/** Valor de la opción que coincide con el texto (exacta o por prefijo). */
export function elegida(sesion: Sesion, texto: string): string | null {
  const buscado = normalizar(texto);
  for (const [etiqueta, valor] of sesion.opciones) if (normalizar(etiqueta) === buscado) return valor;
  for (const [etiqueta, valor] of sesion.opciones) if (buscado && normalizar(etiqueta).startsWith(buscado)) return valor;
  return null;
}
