// API pública para agendar sin chat: espacios libres y reserva.
import { dentroDelLimite, herramientas } from "../app";
import { cotizacionPorEnlace } from "../datos/cotizaciones";
import { MODALIDADES, MODALIDADES_INFO } from "../dominio/modalidades";
import { tokenSeguro } from "../dominio/texto";
import { json, leerJson, mismoOrigen } from "../http/respuestas";
import type { Contexto } from "../http/rutas";

const DIAS_VISIBLES = 14;
// La página pinta los medios desde aquí: una sola fuente para nombres y frases.
const MEDIOS = MODALIDADES.map((id) => ({ id, ...MODALIDADES_INFO[id] }));

export async function espacios({ env, ctx }: Contexto): Promise<Response> {
  const r = await herramientas(env, ctx).verDisponibilidad(DIAS_VISIBLES);
  if (!r.disponible) return json({ detail: "La agenda no está disponible en este momento" }, 503);
  return json({ espacios: r.espacios, modalidades: MEDIOS }, 200, { "Cache-Control": "no-store" });
}

interface Datos {
  inicio: string;
  modalidad: string;
  preferencia: string;
  cotizacion: string;
  nombre: string;
  telefono: string;
  consentimiento: boolean;
}

function leer(c: Record<string, unknown>): Datos {
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return {
    inicio: texto(c.inicio, 40),
    modalidad: texto(c.modalidad, 40),
    preferencia: texto(c.preferencia, 60),
    cotizacion: texto(c.cotizacion, 64),
    nombre: texto(c.nombre, 120),
    telefono: texto(c.telefono, 20).replace(/[^\d+]/g, ""),
    consentimiento: c.consentimiento === true,
  };
}

export async function reservar({ req, env, ctx }: Contexto): Promise<Response> {
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  if (!(await dentroDelLimite(env, `agendar:${req.headers.get("CF-Connecting-IP") ?? "local"}`, 8))) {
    return json({ detail: "Demasiados intentos, espera un minuto" }, 429);
  }
  const cuerpo = await leerJson(req, 4096);
  if (!cuerpo) return json({ detail: "Datos inválidos" }, 400);
  const d = leer(cuerpo);
  const h = herramientas(env, ctx);

  // Con el enlace de una cotización ya sabemos quién es; si no, se registra con su autorización.
  let leadId = (await cotizacionPorEnlace(env.DB, d.cotizacion))?.lead_id ?? null;
  if (!leadId) {
    if (!d.nombre || d.telefono.replace(/\D/g, "").length < 7) return json({ detail: "Escribe tu nombre y un WhatsApp válido" }, 422);
    if (!d.consentimiento) return json({ detail: "Necesitamos tu autorización para guardar tus datos" }, 422);
    leadId = `A-${tokenSeguro(5)}`;
    const r = await h.registrarLead({ id: leadId, nombre: d.nombre, telefono: d.telefono, canal: "web", consentimiento_datos: true });
    if (!r.lead) return json({ detail: "No pudimos guardar tus datos, intenta de nuevo" }, 503);
  }

  const r = await h.agendar(leadId, d.inicio, d.modalidad, d.modalidad === "otro" ? d.preferencia : "");
  if (r.cita) return json({ cita: r.cita }, 201);
  if (r.error === "Ese horario acaba de ser tomado") return json({ detail: "Alguien tomó ese horario hace un momento. Elige otro." }, 409);
  return json({ detail: String(r.error ?? "La agenda no está disponible en este momento") }, r.disponible === false ? 503 : 422);
}
