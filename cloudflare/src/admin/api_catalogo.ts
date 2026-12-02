// API privada del panel: catálogo de servicios (lo que la asesora puede ofrecer y cotizar).
import { RepositorioServicios, validarServicio, type ServicioEditable } from "../datos/servicios";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const MAXIMO_SERVICIOS = 30;

async function listar({ env }: Contexto): Promise<Response> {
  return json({ servicios: await new RepositorioServicios(env.DB).todos() });
}

async function guardar({ env, req }: Contexto): Promise<Response> {
  const crudos = (await leerJson(req, 64_000))?.servicios;
  if (!Array.isArray(crudos) || crudos.length > MAXIMO_SERVICIOS) return json({ detail: "Lista de servicios inválida" }, 422);
  const limpios: ServicioEditable[] = [];
  for (const [i, c] of crudos.entries()) {
    const s = validarServicio((c ?? {}) as Record<string, unknown>);
    if (typeof s === "string") return json({ detail: `Servicio ${i + 1}: ${s}` }, 422);
    if (limpios.some((x) => x.id === s.id)) return json({ detail: `El identificador «${s.id}» está repetido` }, 422);
    limpios.push(s);
  }
  if (!limpios.some((s) => s.activo)) return json({ detail: "Deja al menos un servicio activo: la asesora necesita algo que ofrecer" }, 422);
  await new RepositorioServicios(env.DB).guardarTodos(limpios);
  return json({ servicios: limpios });
}

export function rutasCatalogo(r: Rutas): Rutas {
  return r.agregar("GET", "/api/admin/servicios", privado(listar)).agregar("PUT", "/api/admin/servicios", privado(guardar));
}
