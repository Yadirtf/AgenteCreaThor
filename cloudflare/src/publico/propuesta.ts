// Propuesta pública (/p/<token>) y la respuesta del cliente (aceptar o rechazar).
import { dentroDelLimite } from "../app";
import { RepositorioLeads } from "../datos/leads";
import { RepositorioPropuestas } from "../datos/propuestas";
import { vigente } from "../dominio/propuesta";
import { html as respuestaHtml, json, leerJson, mismoOrigen } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { aceptarPropuesta, rechazarPropuesta } from "../ventas/aceptar";
import { documento, html } from "./plantilla";
import { paginaPropuesta } from "./vista_propuesta";

function noEncontrada(): Response {
  return respuestaHtml(documento({
    titulo: "Propuesta no disponible · CreaThor",
    descripcion: "Este enlace no existe o la propuesta fue retirada.",
    estilos: ["/sitio.css", "/cotizacion.css"],
    cuerpo: html`<main class="cotz cotz-vacia"><img src="/img/emblema-256.png" alt="" width="96" height="96"><h1>No encontramos esta propuesta</h1><p>Puede que el enlace esté incompleto o que se haya retirado.</p><a class="btn btn-oro" href="/">Ir a CreaThor</a></main>`,
  }), 404);
}

export async function verPropuesta({ env, ctx, params, url }: Contexto): Promise<Response> {
  const p = await new RepositorioPropuestas(env.DB).porEnlace(params.token ?? "");
  if (!p) return noEncontrada();
  ctx.waitUntil(new RepositorioPropuestas(env.DB).marcarVista(p.id).catch(() => {}));
  const [lead, proyecto] = await Promise.all([
    new RepositorioLeads(env.DB).obtener(p.lead_id),
    p.estado === "aceptada" ? env.DB.prepare("SELECT enlace FROM proyectos WHERE propuesta_id = ?").bind(p.id).first<{ enlace: string }>() : null,
  ]);
  const cliente = [lead?.nombre.trim().split(/\s+/)[0], lead?.negocio].filter(Boolean).join(" · ");
  return respuestaHtml(documento(paginaPropuesta({ p, cliente, portal: proyecto ? `/proyecto/${proyecto.enlace}` : null }, url.origin)));
}

export async function responderPropuesta({ req, env, ctx, params }: Contexto): Promise<Response> {
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  if (!(await dentroDelLimite(env, `propuesta:${req.headers.get("CF-Connecting-IP") ?? "local"}`, 10))) return json({ detail: "Espera un momento" }, 429);
  const p = await new RepositorioPropuestas(env.DB).porEnlace(params.token ?? "");
  if (!p) return json({ detail: "La propuesta no existe" }, 404);
  if (p.estado !== "enviada" || !vigente(p)) return json({ detail: "Esta propuesta ya no admite respuesta" }, 409);
  const c = await leerJson(req, 2048);
  if (c?.accion === "aceptar") {
    if (c.conforme !== true) return json({ detail: "Confirma que aceptas el alcance y las condiciones" }, 422);
    const proyecto = await aceptarPropuesta(env, ctx, p, "cliente");
    if (!proyecto) return json({ detail: "Esta propuesta ya no admite respuesta" }, 409);
    return json({ portal: `/proyecto/${proyecto.enlace}` });
  }
  if (c?.accion === "rechazar") {
    const motivo = typeof c.motivo === "string" ? c.motivo.trim().slice(0, 500) : "";
    return (await rechazarPropuesta(env, ctx, p, motivo)) ? json({ ok: true }) : json({ detail: "Esta propuesta ya no admite respuesta" }, 409);
  }
  return json({ detail: "Acción inválida" }, 422);
}

