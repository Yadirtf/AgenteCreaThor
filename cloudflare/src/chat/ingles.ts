// Visitantes de /en/ cuando la asesora con IA no está disponible: el flujo guiado es solo en
// español, así que se les ofrece seguir por WhatsApp en inglés, sin dejarlos sin respuesta.
import { enlaceWhatsapp } from "../dominio/negocio";
import { Respuesta } from "./respuesta";

export function sinAsesoraEnIngles(): Respuesta {
  return new Respuesta().decir(
    "Hi there! 👋 Our English-speaking assistant is taking a short break.",
    `Message us on WhatsApp and Yadir, our engineer, will reply in English: ${enlaceWhatsapp("Hi CreaThor, I'd like information about a software project.")}`,
  );
}
