// API privada del panel: agenda (citas, horario semanal y bloqueos).
import { publicador } from "../app";
import { RepositorioAgenda } from "../datos/agenda";
import { RepositorioCitas } from "../datos/citas";
import { limpiarHorario } from "../dominio/agenda";
import { crearEvento } from "../dominio/eventos";
import { desdeBogota, isoBogota } from "../dominio/fechas";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const DIAS_MAXIMOS = 62;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** «2026-12-24» → medianoche de ese día en Bogotá. */
function diaBogota(texto: unknown): Date | null {
  const m = typeof texto === "string" ? FECHA.exec(texto) : null;
  if (!m) return null;
  const d = desdeBogota(Number(m[1]), Number(m[2]), Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

async function ver({ env, url }: Contexto): Promise<Response> {
  const desde = diaBogota(url.searchParams.get("desde")) ?? new Date(Date.now() - 86_400_000);
  const dias = Math.min(Math.max(Number(url.searchParams.get("dias")) || 14, 1), DIAS_MAXIMOS);
  const hasta = new Date(desde.getTime() + dias * 86_400_000);
  const [citas, disponibilidad] = await Promise.all([new RepositorioCitas(env.DB).entre(desde, hasta), new RepositorioAgenda(env.DB).disponibilidad()]);
  return json({
    citas: citas.map((c) => ({ ...c, inicio: isoBogota(c.inicio) })),
    horario: disponibilidad.horario,
    bloqueos: disponibilidad.bloqueos.map((b) => ({ ...b, desde: isoBogota(b.desde), hasta: isoBogota(b.hasta) })),
  });
}

async function guardarHorario({ env, req }: Contexto): Promise<Response> {
  const horario = limpiarHorario((await leerJson(req))?.horario);
  if (!horario) return json({ detail: "Horario inválido" }, 422);
  await new RepositorioAgenda(env.DB).guardarHorario(horario);
  return json({ ok: true, horario });
}

async function bloquear({ env, req }: Contexto): Promise<Response> {
  const c = await leerJson(req);
  const desde = diaBogota(c?.desde);
  const ultimo = diaBogota(c?.hasta ?? c?.desde);
  if (!desde || !ultimo || ultimo < desde) return json({ detail: "Fechas inválidas" }, 422);
  const bloqueo = { id: crypto.randomUUID(), desde, hasta: new Date(ultimo.getTime() + 86_400_000), motivo: String(c?.motivo ?? "").trim() };
  await new RepositorioAgenda(env.DB).agregarBloqueo(bloqueo);
  return json({ ...bloqueo, desde: isoBogota(bloqueo.desde), hasta: isoBogota(bloqueo.hasta) }, 201);
}

async function desbloquear({ env, params }: Contexto): Promise<Response> {
  await new RepositorioAgenda(env.DB).quitarBloqueo(params.id ?? "");
  return json({ ok: true });
}

async function cancelarCita({ env, ctx, params }: Contexto): Promise<Response> {
  const cita = await new RepositorioCitas(env.DB).cancelar(params.id ?? "");
  if (!cita) return json({ detail: "La cita no existe o ya estaba cancelada" }, 404);
  await publicador(env, ctx).publicar(crearEvento("cita.cancelada", cita.lead_id, { cita_id: cita.id, inicio: isoBogota(cita.inicio) }));
  return json({ ok: true });
}

export function rutasAgenda(r: Rutas): Rutas {
  return r
    .agregar("GET", "/api/admin/agenda", privado(ver))
    .agregar("PUT", "/api/admin/agenda/horario", privado(guardarHorario))
    .agregar("POST", "/api/admin/agenda/bloqueos", privado(bloquear))
    .agregar("DELETE", "/api/admin/agenda/bloqueos/:id", privado(desbloquear))
    .agregar("POST", "/api/admin/citas/:id/cancelar", privado(cancelarCita));
}
