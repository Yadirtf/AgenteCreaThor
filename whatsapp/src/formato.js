// Traduce entre WhatsApp (texto) y el gateway (mensajes + opciones/botones).

/** Número de teléfono «+573001112233» a partir de los JID de WhatsApp. */
export function telefonoDe(...jids) {
  for (const jid of jids) {
    if (typeof jid === "string" && /@(s\.whatsapp\.net|c\.us)$/.test(jid)) {
      return "+" + jid.split("@")[0].split(":")[0];
    }
  }
  return "";
}

/** Texto plano de un mensaje entrante, o «» si no es de texto. */
export function textoDe(mensaje) {
  const m = mensaje?.message || {};
  return (m.conversation || m.extendedTextMessage?.text || "").trim();
}

/** WhatsApp no tiene los botones del chat web: se muestran numerados. */
export function conOpciones(mensajes, opciones) {
  const salida = [...mensajes];
  if (opciones?.length) {
    const lista = opciones.map((o, i) => `${i + 1}. ${o}`).join("\n");
    salida.push(`Responde con el número o escribe tu respuesta:\n${lista}`);
  }
  return salida;
}

/** «2» → la segunda opción ofrecida; cualquier otro texto se envía tal cual. */
export function resolverOpcion(texto, opciones) {
  const n = Number(texto.trim());
  if (Number.isInteger(n) && n >= 1 && n <= (opciones?.length || 0)) return opciones[n - 1];
  return texto;
}

/** Pausa «escribiendo…» proporcional al largo, como una persona. */
export const pausaEscritura = (texto) => Math.min(800 + texto.length * 25, 3500);
