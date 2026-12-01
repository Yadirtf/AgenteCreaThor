// CreaThor en un solo Cloudflare Worker.
//   fetch     → sitio estático, /api/chat, webhooks de Telegram y WhatsApp
//   queue     → avisos al ingeniero (antes: consumidor Kafka de ms-notificaciones)
//   scheduled → seguimientos a 48 h y limpieza (cron cada hora)
import { conversar, dentroDelLimite, procesador, seguidor } from "./app";
import { verificarWhatsapp, webhookWhatsapp } from "./canales/whatsapp";
import { webhookTelegram } from "./canales/telegram";
import { limpiar } from "./datos/avisos";
import type { Evento } from "./dominio/eventos";
import { valor, type Env } from "./entorno";

const SEGURIDAD = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cache-Control": "no-store",
};

const json = (datos: unknown, status = 200) =>
  new Response(JSON.stringify(datos), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...SEGURIDAD } });

async function chat(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const origen = req.headers.get("Origin");
  if (origen && origen !== new URL(req.url).origin) return json({ detail: "Origen no permitido" }, 403);
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await dentroDelLimite(env, ip))) return json({ detail: "Demasiados mensajes" }, 429);
  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ detail: "JSON inválido" }, 400);
  }
  const texto = typeof cuerpo.texto === "string" ? cuerpo.texto : "";
  const sesionId = typeof cuerpo.sesion_id === "string" ? cuerpo.sesion_id : null;
  const canal = cuerpo.canal === "whatsapp" ? "whatsapp" : "web";
  const telefono = typeof cuerpo.telefono === "string" ? cuerpo.telefono : "";
  if (texto.length > 1000 || (sesionId?.length ?? 0) > 64 || !/^\+?\d{0,20}$/.test(telefono)) {
    return json({ detail: "Mensaje inválido" }, 422);
  }
  return json(await conversar(env, ctx, { sesionId, texto, canal, telefono }));
}

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const url = new URL(req.url);
    const ruta = `${req.method} ${url.pathname}`;
    switch (ruta) {
      case "POST /api/chat":
        return chat(req, env, ctx);
      case "GET /health":
        return json({ estado: "ok", chat: valor(env.LLM_API_KEY) ? "llm" : "guiado", avisos: env.AVISOS ? "cola" : "directo" });
      case "POST /telegram/webhook":
        return webhookTelegram(req, env, ctx);
      case "GET /whatsapp/webhook":
        return verificarWhatsapp(url, env);
      case "POST /whatsapp/webhook":
        return webhookWhatsapp(req, env, ctx);
    }
    // Lo demás lo sirve «assets» antes de llegar aquí; si no existe, 404.
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response("No encontrado", { status: 404 });
  },

  async queue(lote, env): Promise<void> {
    const p = procesador(env);
    for (const mensaje of lote.messages) {
      try {
        await p.manejar(mensaje.body);
        mensaje.ack();
      } catch (error) {
        console.error("aviso fallido; se reintenta", mensaje.body.tipo, String(error));
        mensaje.retry({ delaySeconds: 30 });
      }
    }
  },

  async scheduled(_evento, env): Promise<void> {
    const enviados = await seguidor(env).revisar();
    if (enviados) console.log(`seguimientos enviados: ${enviados}`);
    await limpiar(env.DB, Date.now());
  },
} satisfies ExportedHandler<Env, Evento>;
