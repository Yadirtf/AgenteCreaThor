// Atiende un mensaje entrante: filtra, consulta al asistente y devuelve las respuestas.
import { conOpciones, resolverOpcion } from "./formato.js";

export const SOLO_TEXTO = "Por ahora solo puedo leer mensajes de texto 🙏 ¿Me lo escribes?";
export const SIN_SENAL = "Uy, se me fue la señal un momento. ¿Me repites tu último mensaje?";

export class Atencion {
  constructor({ gateway, sesiones, permitido, log = console }) {
    this.gateway = gateway;
    this.sesiones = sesiones;
    this.permitido = permitido;
    this.log = log;
  }

  /** Devuelve los textos a enviar (vacío si el contacto no está permitido). */
  async responder({ contacto, telefono, texto }) {
    if (!this.permitido(telefono || contacto)) {
      this.log.info?.(
        `mensaje ignorado de ${telefono || contacto}: no está en WHATSAPP_PERMITIDOS ` +
          "(deja la variable vacía para atender a cualquier número)",
      );
      return [];
    }
    if (!texto) return [SOLO_TEXTO];
    const previa = this.sesiones.obtener(contacto);
    try {
      const r = await this.gateway.conversar({
        sesionId: previa.sesionId,
        texto: resolverOpcion(texto, previa.opciones),
        telefono,
      });
      this.sesiones.guardar(contacto, r.sesion_id, r.opciones);
      return conOpciones(r.mensajes, r.opciones);
    } catch (error) {
      this.log.error?.(`no se pudo consultar al gateway: ${error.message}`);
      return [SIN_SENAL];
    }
  }
}
