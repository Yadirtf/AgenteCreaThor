// Webhook de Telegram. Dos usos:
// - Desde el chat del ingeniero (TELEGRAM_CHAT_ID): comandos (/hoy, /lead…) y botones de los avisos.
// - Desde cualquier otro chat: el mismo asistente de la web (si TELEGRAM_ATENDER_CLIENTES=si).
import { Telegram } from "../avisos/canal";
import { RepositorioSesiones } from "../datos/sesiones";
import { comandoIngeniero } from "../asistente/comandos";
import { PREFIJO, enviarRecordatorio } from "../asistente/recordatorio";
import { idDeContacto } from "../chat/sesion";
import { conversar, dentroDelLimite } from "../app";
import { valor, type Env } from "../entorno";
import { leyendaCotizacion } from "./entrega";
import { resolverOpcion } from "./formato";

interface MensajeTelegram {
  message_id?: number;
  chat?: { id?: number; type?: string };
  text?: string;
}

interface Update {
  message?: MensajeTelegram;
  /** Toque en un botón de un aviso. */
  callback_query?: { id: string; data?: string; message?: MensajeTelegram };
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
  const origen = new URL(req.url).origin;
  if (update.callback_query) {
    ctx.waitUntil(alTocarBoton(env, new Telegram(token), update.callback_query, origen).catch((e) => console.error("telegram botón", String(e))));
    return new Response("ok");
  }
  const chatId = update.message?.chat?.id;
  const texto = (update.message?.text ?? "").trim();
  if (chatId === undefined || update.message?.chat?.type !== "private") return new Response("ok");
  // Se responde a Telegram de inmediato; la conversación (que puede tardar por el LLM) sigue en segundo plano.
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
    await bot.enviarMensaje(chatId, await comandoIngeniero(env.DB, texto, origen), { link_preview_options: { is_disabled: true } });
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

/** Botones de los avisos: solo valen en tu chat (un botón reenviado a otro chat no hace nada). */
async function alTocarBoton(env: Env, bot: Telegram, q: NonNullable<Update["callback_query"]>, origen: string): Promise<void> {
  const chat = q.message?.chat?.id;
  const dato = q.data ?? "";
  if (String(chat) !== valor(env.TELEGRAM_CHAT_ID) || !dato.startsWith(PREFIJO)) {
    await bot.llamar("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  await bot.llamar("answerCallbackQuery", { callback_query_id: q.id, text: "Enviando…" });
  const resultado = await enviarRecordatorio(env, dato.slice(PREFIJO.length), origen);
  // El aviso queda con el resultado y sin el botón, para que no se envíe dos veces.
  await bot.llamar("editMessageText", { chat_id: chat, message_id: q.message?.message_id, text: `${q.message?.text ?? ""}\n\n${resultado}`.slice(0, 4096) });
}
