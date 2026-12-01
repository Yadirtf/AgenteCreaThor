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
