// Utilidades de texto compartidas.

/** Minúsculas, sin tildes y con espacios simples: «Hotelería» → «hoteleria». */
export function normalizar(texto: string): string {
  return texto.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\x00-\x7f]/g, "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}

/** $1.200.000 */
export function formatearCop(valor: unknown): string {
  const n = Math.trunc(Number(valor) || 0);
  return "$" + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function idCorto(prefijo: string): string {
  return `${prefijo}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
}

/** Token aleatorio en hexadecimal (16 bytes = 128 bits): para enlaces que no se deben adivinar. */
export function tokenSeguro(bytes = 16): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Nombre del archivo PDF de una cotización: «CreaThor-C-1a2b3c4d.pdf». */
export function nombrePdf(cotizacionId: string): string {
  return `CreaThor-${cotizacionId.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
}

/** «P01: +20 % por pagos» → «+20 % por pagos» (el cliente no necesita el id de la regla). */
export function explicacionCliente(regla: string): string {
  return regla.replace(/^[A-Z]+\d+:\s*/, "");
}
