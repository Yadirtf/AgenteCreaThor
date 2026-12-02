// Datos de contacto del negocio que se muestran al cliente.
export const WHATSAPP_NEGOCIO = "573184750620";

/** Enlace a WhatsApp con un mensaje ya escrito. */
export function enlaceWhatsapp(mensaje: string, numero = WHATSAPP_NEGOCIO): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(mensaje)}`;
}
