// Lectura pública de una cotización por su enlace (token de 128 bits).
import { aCotizacion, type CotizacionGuardada } from "./bandeja";

export interface CotizacionPublica extends CotizacionGuardada {
  advertencias: string[];
  lead_id: string;
  /** Solo el primer nombre: la página la puede ver cualquiera que tenga el enlace. */
  nombre_cliente: string;
}

export const TOKEN_VALIDO = /^[0-9a-f]{32}$/;

export async function cotizacionPorEnlace(db: D1Database, token: string): Promise<CotizacionPublica | null> {
  if (!TOKEN_VALIDO.test(token)) return null;
  const f = await db
    .prepare("SELECT c.*, l.nombre AS nombre_cliente FROM cotizaciones c LEFT JOIN leads l ON l.id = c.lead_id WHERE c.enlace = ?")
    .bind(token)
    .first<Record<string, unknown>>();
  if (!f) return null;
  return {
    ...aCotizacion(f),
    advertencias: JSON.parse(String(f.advertencias || "[]")) as string[],
    lead_id: String(f.lead_id),
    nombre_cliente: String(f.nombre_cliente ?? "").trim().split(/\s+/)[0] ?? "",
  };
}
