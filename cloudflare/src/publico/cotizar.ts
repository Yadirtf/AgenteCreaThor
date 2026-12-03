// Cotizador rápido (/cotizar.html): precio orientativo al instante y, si el cliente quiere,
// la cotización formal con su enlace y PDF, sin pasar por el chat.
import { dentroDelLimite, herramientas } from "../app";
import { RepositorioServicios } from "../datos/servicios";
import { REQUISITOS_SOPORTADOS } from "../dominio/cotizador";
import { explicacionCliente, tokenSeguro } from "../dominio/texto";
import { json, leerJson, mismoOrigen } from "../http/respuestas";
import type { Contexto } from "../http/rutas";

const ip = (req: Request) => req.headers.get("CF-Connecting-IP") ?? "local";

/** Solo requisitos conocidos y valores cortos: el motor ignora lo demás, pero no se guarda basura. */
function requisitos(crudo: unknown): Record<string, string> {
  if (typeof crudo !== "object" || crudo === null) return {};
  return Object.fromEntries(
    Object.entries(crudo as Record<string, unknown>)
      .filter(([k, v]) => REQUISITOS_SOPORTADOS.includes(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean"))
      .map(([k, v]) => [k, String(v).slice(0, 12)]),
  );
}

export async function opcionesCotizador({ env }: Contexto): Promise<Response> {
  const servicios = (await new RepositorioServicios(env.DB).todos())
    .filter((s) => s.activo)
    .map(({ id, nombre, descripcion, categoria, precio_base_cop, semanas_estimadas }) => ({ id, nombre, descripcion, categoria, precio_base_cop, semanas_estimadas }));
  return json({ servicios }, 200, { "Cache-Control": "public, max-age=60" });
}

export async function estimarPublico({ req, env, ctx }: Contexto): Promise<Response> {
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  if (!(await dentroDelLimite(env, `estimar:${ip(req)}`, 90))) return json({ detail: "Vas muy rápido, espera un momento" }, 429);
  const cuerpo = await leerJson(req, 2048);
  const r = await herramientas(env, ctx).estimar(String(cuerpo?.servicio ?? ""), requisitos(cuerpo?.requisitos));
  if (!r) return json({ detail: "Elige un servicio" }, 422);
  const e = r.estimacion;
  return json({
    servicio: r.servicio,
    precio_min_cop: e.precio_min_cop,
    precio_max_cop: e.precio_max_cop,
    semanas: e.semanas,
    detalle: e.reglas_aplicadas.map(explicacionCliente),
    advertencias: e.advertencias,
    requiere_revision: e.requiere_revision_humana,
  });
}

export async function enviarCotizacion({ req, env, ctx, url }: Contexto): Promise<Response> {
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  if (!(await dentroDelLimite(env, `cotizar:${ip(req)}`, 6))) return json({ detail: "Demasiados intentos, espera un minuto" }, 429);
  const c = await leerJson(req, 4096);
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const nombre = texto(c?.nombre, 120);
  const telefono = texto(c?.telefono, 20).replace(/[^\d+]/g, "");
  if (!nombre || telefono.replace(/\D/g, "").length < 7) return json({ detail: "Escribe tu nombre y un WhatsApp válido" }, 422);
  if (c?.consentimiento !== true) return json({ detail: "Necesitamos tu autorización para guardar tus datos" }, 422);

  const h = herramientas(env, ctx);
  const servicio = String(c?.servicio ?? "");
  if (!(await h.estimar(servicio, {}))) return json({ detail: "Elige un servicio" }, 422);
  const id = `Q-${tokenSeguro(5)}`;
  const registro = await h.registrarLead({ id, nombre, telefono, canal: "web", necesidad: texto(c?.necesidad, 300), consentimiento_datos: true });
  if (!registro.lead) return json({ detail: "No pudimos guardar tus datos, intenta de nuevo" }, 503);
  const r = await h.cotizar(servicio, id, requisitos(c?.requisitos));
  const emitida = h.emitidas.at(-1);
  if (r.error) return json({ detail: "Elige un servicio" }, 422);
  if (!emitida) return json({ detail: "No pudimos generar tu cotización, intenta de nuevo" }, 503);
  return json({ url: `${url.origin}/c/${emitida.enlace}` }, 201);
}
