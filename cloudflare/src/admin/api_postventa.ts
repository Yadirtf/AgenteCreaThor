// API privada de postventa: responder solicitudes de soporte y publicar reseñas.
import { RepositorioResenas, RepositorioSoporte } from "../datos/postventa";
import { esEstadoSolicitud } from "../dominio/postventa";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const ID = /^[A-Za-z0-9_-]{3,64}$/;

async function responder({ env, req, params }: Contexto): Promise<Response> {
  const c = (await leerJson(req, 8192)) ?? {};
  if (!esEstadoSolicitud(c.estado)) return json({ detail: "Estado inválido" }, 422);
  const respuesta = typeof c.respuesta === "string" ? c.respuesta : "";
  const s = ID.test(params.id ?? "") ? await new RepositorioSoporte(env.DB).actualizar(params.id!, c.estado, respuesta) : null;
  return s ? json({ solicitud: s }) : json({ detail: "La solicitud no existe" }, 404);
}

async function resenas({ env }: Contexto): Promise<Response> {
  return json({ resenas: await new RepositorioResenas(env.DB).todas() });
}

async function publicar({ env, req, params }: Contexto): Promise<Response> {
  const c = (await leerJson(req)) ?? {};
  if (typeof c.publicada !== "boolean" || !ID.test(params.proyecto ?? "")) return json({ detail: "Petición inválida" }, 422);
  const ok = await new RepositorioResenas(env.DB).publicar(params.proyecto!, c.publicada);
  return ok ? json({ ok: true }) : json({ detail: "El cliente pidió no publicarla" }, 409);
}

export function rutasPostventa(r: Rutas): Rutas {
  return r
    .agregar("PATCH", "/api/admin/solicitudes/:id", privado(responder))
    .agregar("GET", "/api/admin/resenas", privado(resenas))
    .agregar("PUT", "/api/admin/resenas/:proyecto", privado(publicar));
}
