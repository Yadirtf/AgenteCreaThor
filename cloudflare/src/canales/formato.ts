// WhatsApp y Telegram no tienen los botones del chat web: las opciones se numeran.

export function conOpciones(mensajes: string[], opciones: string[]): string[] {
  if (!opciones.length) return [...mensajes];
  const lista = opciones.map((o, i) => `${i + 1}. ${o}`).join("\n");
  return [...mensajes, `Responde con el número o escribe tu respuesta:\n${lista}`];
}

/** «2» → la segunda opción ofrecida; cualquier otro texto pasa tal cual. */
export function resolverOpcion(texto: string, opciones: string[]): string {
  const n = Number(texto.trim());
  return Number.isInteger(n) && n >= 1 && n <= opciones.length ? (opciones[n - 1] ?? texto) : texto;
}

/** Lista de números permitidos (vacía = todos). Se comparan solo los dígitos. */
export function crearFiltro(lista: string): (telefono: string) => boolean {
  const digitos = (t: string) => t.replace(/\D/g, "");
  const numeros = new Set(lista.split(",").map(digitos).filter((n) => n.length >= 7));
  return (telefono) => numeros.size === 0 || numeros.has(digitos(telefono));
}
