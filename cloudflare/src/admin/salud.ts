// Estado del sistema: qué está conectado, qué falla y qué hacer. Cada revisión es independiente.
import { Telegram } from "../avisos/canal";
import { ULTIMO_CRON } from "../asistente/programadas";
import { numero, valor, type Env } from "../entorno";

export type Estado = "ok" | "aviso" | "apagado" | "error";

export interface Pieza {
  id: string;
  nombre: string;
  estado: Estado;
  detalle: string;
}

const HORA = 3_600_000;

async function telegram(env: Env, ahora: number): Promise<Pieza> {
  const base = { id: "telegram", nombre: "Avisos por Telegram" };
  const token = valor(env.TELEGRAM_TOKEN);
  if (!token || !valor(env.TELEGRAM_CHAT_ID)) {
    return { ...base, estado: "apagado", detalle: "Falta TELEGRAM_TOKEN o TELEGRAM_CHAT_ID en el entorno «produccion». Los avisos quedan solo en los registros." };
  }
  try {
    const bot = new Telegram(token);
    const [yo, webhook] = (await Promise.all([bot.llamar("getMe", {}), bot.llamar("getWebhookInfo", {})])) as [
      { username?: string },
      { url?: string; pending_update_count?: number; last_error_date?: number; last_error_message?: string },
    ];
    const nombre = `@${yo.username ?? "bot"}`;
    if (!webhook.url) return { ...base, estado: "aviso", detalle: `${nombre} envía avisos, pero no recibe mensajes: falta registrar el webhook (se hace solo al desplegar).` };
    const errorReciente = webhook.last_error_date && ahora - webhook.last_error_date * 1000 < 24 * HORA;
    if (errorReciente) return { ...base, estado: "aviso", detalle: `${nombre}: Telegram reportó «${webhook.last_error_message ?? "error"}» en las últimas 24 h.` };
    const pendientes = webhook.pending_update_count ?? 0;
    return { ...base, estado: "ok", detalle: `${nombre} conectado${pendientes ? ` · ${pendientes} mensajes en espera` : ""}.` };
  } catch (error) {
    return { ...base, estado: "error", detalle: String(error instanceof Error ? error.message : error) };
  }
}

async function asesora(env: Env, db: D1Database, ahora: number): Promise<Pieza> {
  const base = { id: "ia", nombre: "Asesora con IA" };
  if (!valor(env.LLM_API_KEY)) return { ...base, estado: "apagado", detalle: "Sin LLM_API_KEY: la asesora atiende en modo guiado (con botones)." };
  const tope = numero(env.LLM_MAX_DIARIO, 300);
  const hoy = new Date(ahora).toISOString().slice(0, 10);
  const usados = (await db.prepare("SELECT cuenta FROM contadores WHERE clave = ?").bind(`llm:${hoy}`).first<{ cuenta: number }>())?.cuenta ?? 0;
  const modelo = valor(env.LLM_MODELO) || "openai/gpt-4o-mini";
  if (tope > 0 && usados >= tope) return { ...base, estado: "aviso", detalle: `Llegó al tope de hoy (${tope}). Sigue en modo guiado hasta mañana.` };
  return { ...base, estado: tope > 0 && usados >= tope * 0.85 ? "aviso" : "ok", detalle: `${modelo} · ${usados}${tope > 0 ? ` de ${tope}` : ""} mensajes hoy.` };
}

function whatsapp(env: Env): Pieza {
  const base = { id: "whatsapp", nombre: "WhatsApp (API de Meta)" };
  const listo = valor(env.WHATSAPP_TOKEN) && valor(env.WHATSAPP_PHONE_ID) && valor(env.WHATSAPP_APP_SECRET);
  return listo ? { ...base, estado: "ok", detalle: "Configurado. La asesora responde en tu número de empresa." } : { ...base, estado: "apagado", detalle: "Sin configurar. Los clientes te escriben a tu WhatsApp personal." };
}

async function cron(db: D1Database, ahora: number): Promise<Pieza> {
  const base = { id: "cron", nombre: "Tareas automáticas" };
  const f = await db.prepare("SELECT valor FROM ajustes WHERE clave = ?").bind(ULTIMO_CRON).first<{ valor: string }>();
  if (!f) return { ...base, estado: "aviso", detalle: "Aún no han corrido. Corren cada hora en punto." };
  const { en, ok } = JSON.parse(f.valor) as { en: string; ok: boolean };
  const hace = Math.round((ahora - Date.parse(en)) / 60_000);
  const cuando = hace < 60 ? `hace ${hace} min` : `hace ${Math.round(hace / 60)} h`;
  if (hace > 130) return { ...base, estado: "error", detalle: `La última vez fue ${cuando}. Revisa el cron en Cloudflare.` };
  return ok
    ? { ...base, estado: "ok", detalle: `Resumen, seguimientos y preparación de reuniones al día (${cuando}).` }
    : { ...base, estado: "aviso", detalle: `Una tarea falló ${cuando}. Mira los registros con «npx wrangler tail».` };
}

export async function revisar(env: Env, ahora = Date.now()): Promise<Pieza[]> {
  return Promise.all([telegram(env, ahora), asesora(env, env.DB, ahora), cron(env.DB, ahora), whatsapp(env)]);
}

export interface Datos {
  clientes: number;
  conversaciones: number;
  seguimientos: number;
  citas: number;
}

export async function contarDatos(db: D1Database, ahora = new Date()): Promise<Datos> {
  const f = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM leads) AS clientes, (SELECT COUNT(*) FROM sesiones) AS conversaciones,
              (SELECT COUNT(*) FROM seguimientos) AS seguimientos,
              (SELECT COUNT(*) FROM citas WHERE estado = 'agendada' AND inicio >= ?) AS citas`,
    )
    .bind(ahora.toISOString())
    .first<Datos>();
  return f ?? { clientes: 0, conversaciones: 0, seguimientos: 0, citas: 0 };
}
