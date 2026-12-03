// Bindings y variables del Worker (ver wrangler.jsonc). Los secretos llegan con `wrangler secret put`.
import type { Evento } from "./dominio/eventos";

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  /** Cola de avisos (Cloudflare Queues). Opcional: sin ella se usa waitUntil. */
  AVISOS?: Queue<Evento>;

  NOMBRE_ASESORA?: string;
  LLM_API_KEY?: string;
  LLM_MODELO?: string;
  LLM_URL?: string;
  LLM_MAX_DIARIO?: string;
  SEGUIMIENTO_HORAS?: string;

  TELEGRAM_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_ATENDER_CLIENTES?: string;

  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_ID?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WHATSAPP_APP_SECRET?: string;
  WHATSAPP_PERMITIDOS?: string;
  WHATSAPP_GRAPH_VERSION?: string;

  /** Clave del panel de administración (secreto, mínimo 12 caracteres). Sin ella el panel está apagado. */
  ADMIN_CLAVE?: string;
  /** Dirección pública del sitio, para los enlaces de los avisos programados (cron). */
  SITIO_URL?: string;
}

/** Quita espacios y comillas que se cuelan al pegar valores (p. ej. desde Windows). */
export function valor(texto: string | undefined): string {
  return (texto ?? "").trim().replace(/^["']|["']$/g, "");
}

export function numero(texto: string | undefined, porDefecto: number): number {
  const n = Number(valor(texto));
  return Number.isFinite(n) && valor(texto) !== "" ? n : porDefecto;
}

/** Dirección pública del sitio para enlaces fuera de una petición (cron, avisos), sin «/» final. */
export function sitio(env: Env): string {
  return (valor(env.SITIO_URL) || "https://mi.creathor.workers.dev").replace(/\/+$/, "");
}
