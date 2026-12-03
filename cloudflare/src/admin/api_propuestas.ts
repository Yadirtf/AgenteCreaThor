// API privada: propuestas formales de un cliente (crear, editar, enviar, marcar aceptada).
import { Bandeja } from "../datos/bandeja";
import { RepositorioPropuestas } from "../datos/propuestas";
import { RepositorioServicios } from "../datos/servicios";
import { CONDICIONES_POR_DEFECTO, HITOS_POR_DEFECTO, validarPropuesta, type DatosPropuesta } from "../dominio/propuesta";
import { avanzar } from "../dominio/etapas";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { contenidoDe } from "../publico/contenido_servicios";
import { aceptarPropuesta } from "../ventas/aceptar";
import { privado } from "./acceso";

const ID = /^[A-Za-z0-9_-]{3,64}$/;
const NO_EXISTE = () => json({ detail: "La propuesta no existe o ya fue respondida" }, 404);

/** Borrador sugerido a partir de la última cotización: tú solo ajustas. */
async function sugerencia(env: Contexto["env"], leadId: string): Promise<DatosPropuesta | null> {
  const ficha = await new Bandeja(env.DB).ficha(leadId);
  if (!ficha) return null;
  const c = ficha.cotizaciones[0];
  const servicio = c ? (await new RepositorioServicios(env.DB).todos()).find((s) => s.id === c.servicio_id) : undefined;
  const nombre = c?.servicio_nombre || "tu proyecto";
  const semanas = c?.semanas || servicio?.semanas_estimadas || 8;
  return {
    titulo: `${nombre} para ${ficha.lead.negocio || ficha.lead.nombre}`,
    resumen: ficha.lead.necesidad ? `Lo que necesitas: ${ficha.lead.necesidad}` : "",
    alcance: contenidoDe(servicio?.categoria ?? "software").incluye,
    hitos: HITOS_POR_DEFECTO(semanas),
    valor_cop: c ? Math.round((c.precio_min_cop + c.precio_max_cop) / 2 / 50_000) * 50_000 : servicio?.precio_base_cop ?? 0,
    validez_dias: 15,
    condiciones: CONDICIONES_POR_DEFECTO,
  };
}

async function listar({ env, params, url }: Contexto): Promise<Response> {
  if (!ID.test(params.id ?? "")) return json({ detail: "Cliente inválido" }, 404);
  const propuestas = await new RepositorioPropuestas(env.DB).deLead(params.id!);
  return json({ propuestas, sugerida: await sugerencia(env, params.id!), origen: url.origin });
}

async function crear({ env, req, params }: Contexto): Promise<Response> {
  const d = validarPropuesta((await leerJson(req, 32_000)) ?? {});
  if (typeof d === "string") return json({ detail: d }, 422);
  if (!ID.test(params.id ?? "") || !(await new Bandeja(env.DB).ficha(params.id!))) return json({ detail: "El cliente no existe" }, 404);
  return json(await new RepositorioPropuestas(env.DB).crear(params.id!, d), 201);
}

async function actualizar({ env, req, params }: Contexto): Promise<Response> {
  const d = validarPropuesta((await leerJson(req, 32_000)) ?? {});
  if (typeof d === "string") return json({ detail: d }, 422);
  const p = ID.test(params.id ?? "") ? await new RepositorioPropuestas(env.DB).actualizar(params.id!, d) : null;
  return p ? json(p) : NO_EXISTE();
}

async function enviar({ env, params, url }: Contexto): Promise<Response> {
  const p = ID.test(params.id ?? "") ? await new RepositorioPropuestas(env.DB).enviar(params.id!) : null;
  if (!p) return NO_EXISTE();
  const bandeja = new Bandeja(env.DB);
  const ficha = await bandeja.ficha(p.lead_id);
  if (ficha) await bandeja.cambiarEtapa(p.lead_id, avanzar(ficha.lead.etapa, "negociacion"));
  return json({ propuesta: p, url: `${url.origin}/p/${p.enlace}` });
}

async function aceptar({ env, ctx, params }: Contexto): Promise<Response> {
  const propuesta = ID.test(params.id ?? "") ? await new RepositorioPropuestas(env.DB).obtener(params.id!) : null;
  const proyecto = propuesta ? await aceptarPropuesta(env, ctx, propuesta, "ingeniero") : null;
  return proyecto ? json({ proyecto }) : json({ detail: "Solo se puede aceptar una propuesta enviada y sin responder" }, 409);
}

async function borrar({ env, params }: Contexto): Promise<Response> {
  if (ID.test(params.id ?? "")) await new RepositorioPropuestas(env.DB).borrar(params.id!);
  return json({ ok: true });
}

export function rutasPropuestas(r: Rutas): Rutas {
  return r
    .agregar("GET", "/api/admin/leads/:id/propuestas", privado(listar))
    .agregar("POST", "/api/admin/leads/:id/propuestas", privado(crear))
    .agregar("PUT", "/api/admin/propuestas/:id", privado(actualizar))
    .agregar("DELETE", "/api/admin/propuestas/:id", privado(borrar))
    .agregar("POST", "/api/admin/propuestas/:id/enviar", privado(enviar))
    .agregar("POST", "/api/admin/propuestas/:id/aceptar", privado(aceptar));
}
