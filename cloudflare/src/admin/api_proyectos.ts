// API privada: proyectos en curso (hitos, novedades para el cliente y estado).
import { RepositorioResenas, RepositorioSoporte } from "../datos/postventa";
import { RepositorioProyectos } from "../datos/proyectos";
import { ESTADOS_HITO, ESTADOS_PROYECTO, marcarHito, publicarNovedad, type EstadoHito, type EstadoProyecto } from "../dominio/proyecto";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const ID = /^[A-Za-z0-9_-]{3,64}$/;
const NO_EXISTE = () => json({ detail: "El proyecto no existe" }, 404);

async function listar({ env, url }: Contexto): Promise<Response> {
  return json({ proyectos: await new RepositorioProyectos(env.DB).todos(), origen: url.origin });
}

async function ver({ env, params, url }: Contexto): Promise<Response> {
  const p = ID.test(params.id ?? "") ? await new RepositorioProyectos(env.DB).obtener(params.id!) : null;
  if (!p) return NO_EXISTE();
  const [solicitudes, resena] = await Promise.all([new RepositorioSoporte(env.DB).deProyecto(p.id), new RepositorioResenas(env.DB).deProyecto(p.id)]);
  return json({ proyecto: p, solicitudes, resena, origen: url.origin });
}

/** Cambios puntuales: estado de un hito, estado o nombre del proyecto, o una novedad nueva. */
async function cambiar({ env, req, params }: Contexto): Promise<Response> {
  const repo = new RepositorioProyectos(env.DB);
  const p = ID.test(params.id ?? "") ? await repo.obtener(params.id!) : null;
  if (!p) return NO_EXISTE();
  const c = (await leerJson(req, 8192)) ?? {};
  if (typeof c.hito === "number") {
    if (!p.hitos[c.hito] || !(ESTADOS_HITO as readonly unknown[]).includes(c.estado_hito)) return json({ detail: "Hito inválido" }, 422);
    p.hitos = marcarHito(p.hitos, c.hito, c.estado_hito as EstadoHito);
  }
  if (c.estado !== undefined) {
    if (!(ESTADOS_PROYECTO as readonly unknown[]).includes(c.estado)) return json({ detail: "Estado inválido" }, 422);
    p.estado = c.estado as EstadoProyecto;
  }
  if (typeof c.nombre === "string" && c.nombre.trim()) p.nombre = c.nombre.trim().slice(0, 120);
  if (typeof c.novedad === "string") {
    if (!c.novedad.trim()) return json({ detail: "La novedad está vacía" }, 422);
    p.novedades = publicarNovedad(p.novedades, c.novedad);
  }
  return json({ proyecto: await repo.guardar(p) });
}

export function rutasProyectos(r: Rutas): Rutas {
  return r
    .agregar("GET", "/api/admin/proyectos", privado(listar))
    .agregar("GET", "/api/admin/proyectos/:id", privado(ver))
    .agregar("PATCH", "/api/admin/proyectos/:id", privado(cambiar));
}
