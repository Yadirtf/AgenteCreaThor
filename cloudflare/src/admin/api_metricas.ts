// API privada del panel: tablero de métricas.
import { tablero } from "../datos/metricas";
import { numero } from "../entorno";
import { json } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const PERIODOS = new Set([7, 30, 90]);

async function metricas({ env, url }: Contexto): Promise<Response> {
  const pedido = Number(url.searchParams.get("dias"));
  const dias = PERIODOS.has(pedido) ? pedido : 30;
  const hoy = new Date().toISOString().slice(0, 10);
  const [t, llm] = await Promise.all([
    tablero(env.DB, dias),
    env.DB.prepare("SELECT cuenta FROM contadores WHERE clave = ?").bind(`llm:${hoy}`).first<{ cuenta: number }>(),
  ]);
  return json({ ...t, llm: { usados: llm?.cuenta ?? 0, tope: numero(env.LLM_MAX_DIARIO, 300) } });
}

export function rutasMetricas(r: Rutas): Rutas {
  return r.agregar("GET", "/api/admin/metricas", privado(metricas));
}
