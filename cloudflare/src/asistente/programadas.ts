// Lo que hace el cron cada hora. Cada tarea va aislada: si una falla, las demás siguen.
import { canalAvisos, seguidor } from "../app";
import { enviarResumen } from "../avisos/resumen";
import { Auditoria } from "../datos/auditoria";
import { RegistroIdempotencia, limpiar } from "../datos/avisos";
import { sitio, type Env } from "../entorno";
import { prepararReuniones } from "./preparacion";

/** Clave en `ajustes` con el último paso del cron (lo muestra el estado del sistema). */
export const ULTIMO_CRON = "cron_ultimo";

async function tarea(nombre: string, hacer: () => Promise<unknown>): Promise<boolean> {
  try {
    await hacer();
    return true;
  } catch (error) {
    console.error(`tarea programada fallida: ${nombre}`, String(error));
    return false;
  }
}

export async function tareasProgramadas(env: Env, ahora: Date): Promise<void> {
  const canal = canalAvisos(env);
  const registro = new RegistroIdempotencia(env.DB);
  const base = sitio(env);
  const resultados = await Promise.all([
    tarea("seguimientos", () => seguidor(env).revisar()),
    tarea("resumen diario", () => enviarResumen(env.DB, canal, registro, ahora, `${base}/admin/`)),
    tarea("preparación de reuniones", () => prepararReuniones(env.DB, canal, registro, ahora, base)),
  ]);
  await tarea("limpieza", () => Promise.all([limpiar(env.DB, ahora.getTime()), new Auditoria(env.DB).limpiar(ahora.getTime())]));
  const estado = JSON.stringify({ en: ahora.toISOString(), ok: resultados.every(Boolean) });
  await tarea("registro", () =>
    env.DB.prepare("INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor").bind(ULTIMO_CRON, estado).run(),
  );
}
