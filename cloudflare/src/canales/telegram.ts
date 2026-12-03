// Webhook de Telegram. Dos usos:
// - Desde el chat del ingeniero (TELEGRAM_CHAT_ID): /leads y /citas para revisar sin panel.
// - Desde cualquier otro chat: el mismo asistente de la web (si TELEGRAM_ATENDER_CLIENTES=si).
import { Telegram } from "../avisos/canal";
import { RepositorioSesiones } from "../datos/sesiones";
import { RepositorioCitas } from "../datos/citas";
import { RepositorioLeads } from "../datos/leads";
import { etiquetaEspacio } from "../dominio/fechas";
import { idDeContacto } from "../chat/sesion";
import { conversar, dentroDelLimite } from "../app";
import { valor, type Env } from "../entorno";
import { leyendaCotizacion } from "./entrega";
import { resolverOpcion } from "./formato";

interface Update {
  message?: { chat?: { id?: number; type?: string }; text?: string };
}

/** Compara secretos en tiempo constante. */
export function iguales(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diferencia = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diferencia |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diferencia === 0;
}

export async function webhookTelegram(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const secreto = valor(env.TELEGRAM_WEBHOOK_SECRET);
  const token = valor(env.TELEGRAM_TOKEN);
  if (!secreto || !token) return new Response("No configurado", { status: 404 });
  if (!iguales(req.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "", secreto)) return new Response("Prohibido", { status: 403 });
  const update = (await req.json().catch(() => ({}))) as Update;
  const chatId = update.message?.chat?.id;
  const texto = (update.message?.text ?? "").trim();
  if (chatId === undefined || update.message?.chat?.type !== "private") return new Response("ok");
  // Se responde a Telegram de inmediato; la conversación (que puede tardar por el LLM) sigue en segundo plano.
  const origen = new URL(req.url).origin;
  ctx.waitUntil(atender(env, ctx, new Telegram(token), chatId, texto, origen).catch((e) => console.error("telegram", String(e))));
  return new Response("ok");
}

async function atender(env: Env, ctx: ExecutionContext, bot: Telegram, chatId: number, texto: string, origen: string): Promise<void> {
  if (texto.startsWith("/id")) {
    await bot.enviarMensaje(chatId, `Tu chat id es ${chatId}. Cárgalo con: npx wrangler secret put TELEGRAM_CHAT_ID`);
    return;
  }
  const esIngeniero = String(chatId) === valor(env.TELEGRAM_CHAT_ID);
  if (esIngeniero) {
    await bot.enviarMensaje(chatId, await comandoIngeniero(env, texto));
    return;
  }
  if (valor(env.TELEGRAM_ATENDER_CLIENTES).toLowerCase() !== "si") {
    await bot.enviarMensaje(chatId, `Hola 👋 Este bot envía avisos a CreaThor. Tu chat id es ${chatId}.`);
    return;
  }
  if (!texto) {
    await bot.enviarMensaje(chatId, "Por ahora solo puedo leer mensajes de texto 🙏 ¿Me lo escribes?");
    return;
  }
  if (!(await dentroDelLimite(env, `tg:${chatId}`, 20))) return;
  const sesionId = await idDeContacto("telegram", String(chatId));
  const previa = await new RepositorioSesiones(env.DB).obtener(sesionId);
  const entrada = texto === "/start" ? "" : resolverOpcion(texto, previa?.mostradas ?? []);
  const r = await conversar(env, ctx, { sesionId, texto: entrada, canal: "telegram", crearConId: true, contacto: String(chatId), origen });
  const teclado = r.opciones.length
    ? { reply_markup: { keyboard: r.opciones.map((o) => [{ text: o }]), resize_keyboard: true, one_time_keyboard: true } }
    : { reply_markup: { remove_keyboard: true } };
  for (const [i, m] of r.mensajes.entries()) {
    await bot.enviarMensaje(chatId, m, i === r.mensajes.length - 1 ? teclado : {});
  }
  if (r.cotizacion) {
    // Telegram descarga el PDF desde la URL pública (no se genera dos veces en este Worker).
    await bot.llamar("sendDocument", { chat_id: chatId, document: r.cotizacion.pdf, caption: leyendaCotizacion(r.cotizacion) });
  }
}

async function comandoIngeniero(env: Env, texto: string): Promise<string> {
  if (texto.startsWith("/leads")) {
    const leads = await new RepositorioLeads(env.DB).recientes(8);
    if (!leads.length) return "Aún no hay leads registrados.";
    return leads
      .map((l) => `${l.calificado ? "✅" : "•"} ${l.nombre} · ${l.etapa} · ${l.puntaje}/100\n   ${l.id} · ${l.telefono || "sin teléfono"} · ${l.canal}`)
      .join("\n");
  }
  if (texto.startsWith("/citas")) {
    const citas = await new RepositorioCitas(env.DB).proximas(new Date(), 10);
    if (!citas.length) return "No hay citas próximas.";
    return citas.map((c) => `📅 ${etiquetaEspacio(c.inicio)} · ${c.modalidad} · ${c.lead_id}`).join("\n");
  }
  return "✅ Este chat recibe los avisos de CreaThor.\n/leads · últimos leads\n/citas · próximas reuniones";
}

