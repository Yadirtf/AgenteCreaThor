// API privada: estado del sistema y registro de acciones sensibles.
import { Auditoria } from "../datos/auditoria";
import { json } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";
import { contarDatos, revisar } from "./salud";

async function salud({ env }: Contexto): Promise<Response> {
  const [piezas, datos, auditoria] = await Promise.all([revisar(env), contarDatos(env.DB), new Auditoria(env.DB).recientes()]);
  return json({ revisado: new Date().toISOString(), piezas, datos, auditoria });
}

export function rutasSalud(r: Rutas): Rutas {
  return r.agregar("GET", "/api/admin/salud", privado(salud));
}
