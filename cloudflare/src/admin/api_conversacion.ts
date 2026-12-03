// API privada: tomar el control del chat de un cliente y responderle a mano.
import { SinConversacion, cambiarControl, responderComoIngeniero } from "../chat/control";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const ID_VALIDO = /^[A-Za-z0-9_-]{3,64}$/;

function fallo(e: unknown): Response {
  if (e instanceof SinConversacion) return json({ detail: e.message }, 409);
  console.error("respuesta manual fallida", String(e));
  return json({ detail: "No se pudo entregar el mensaje al cliente. Intenta de nuevo." }, 502);
}

async function control({ env, req, params }: Contexto): Promise<Response> {
  const cuerpo = await leerJson(req);
  if (!ID_VALIDO.test(params.id ?? "") || typeof cuerpo?.activo !== "boolean") return json({ detail: "Datos inválidos" }, 422);
  try {
    return json({ atendida: await cambiarControl(env, params.id!, cuerpo.activo) });
  } catch (e) {
    return fallo(e);
  }
}

async function responder({ env, req, params }: Contexto): Promise<Response> {
  const cuerpo = await leerJson(req, 8192);
  const texto = typeof cuerpo?.texto === "string" ? cuerpo.texto.trim() : "";
  if (!ID_VALIDO.test(params.id ?? "") || !texto) return json({ detail: "Escribe un mensaje" }, 422);
  try {
    return json(await responderComoIngeniero(env, params.id!, texto), 201);
  } catch (e) {
    return fallo(e);
  }
}

export function rutasConversacion(r: Rutas): Rutas {
  return r
    .agregar("PUT", "/api/admin/leads/:id/control", privado(control))
    .agregar("POST", "/api/admin/leads/:id/mensajes", privado(responder));
}
