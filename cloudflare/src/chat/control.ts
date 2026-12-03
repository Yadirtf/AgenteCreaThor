// Tomar el control de una conversación: la asesora calla y respondes tú desde el panel.
// La respuesta llega al cliente por su mismo canal; en la web, el chat la recoge al consultar.
import { Telegram } from "../avisos/canal";
import { enviar as enviarWhatsapp } from "../canales/whatsapp";
import { RepositorioSesiones } from "../datos/sesiones";
import { valor, type Env } from "../entorno";
import { anotarIngeniero, type Linea, type Sesion } from "./sesion";

export class SinConversacion extends Error {}

/**
 * Escribe al cliente por su canal. Devuelve false si el canal no admite mensajes salientes
 * (la web: el chat del sitio los recoge al consultar /api/chat/<sesión>/nuevos).
 */
export async function entregarPorCanal(env: Env, canal: unknown, contacto: unknown, texto: string): Promise<boolean> {
  if (typeof contacto !== "string" || !contacto) return false;
  if (canal === "telegram") {
    await new Telegram(valor(env.TELEGRAM_TOKEN)).enviarMensaje(contacto, texto, { reply_markup: { remove_keyboard: true } });
    return true;
  }
  if (canal === "whatsapp") {
    await enviarWhatsapp(env, contacto, [texto]);
    return true;
  }
  return false;
}

async function entregar(env: Env, s: Sesion, texto: string): Promise<void> {
  await entregarPorCanal(env, s.datos.canal, s.datos.contacto, texto);
}

async function sesionDe(env: Env, lead: string): Promise<{ repo: RepositorioSesiones; s: Sesion }> {
  const repo = new RepositorioSesiones(env.DB);
  const s = await repo.deLead(lead);
  if (!s) throw new SinConversacion("Este cliente no tiene una conversación abierta");
  return { repo, s };
}

export async function cambiarControl(env: Env, lead: string, activo: boolean, ahora = Date.now()): Promise<number | null> {
  const { repo, s } = await sesionDe(env, lead);
  if (activo) s.atendida ??= ahora;
  else delete s.atendida;
  await repo.guardar(s, ahora);
  return s.atendida ?? null;
}

/** Envía tu respuesta. Responder toma el control si aún no lo tenías. */
export async function responderComoIngeniero(env: Env, lead: string, texto: string, ahora = Date.now()): Promise<Linea> {
  const { repo, s } = await sesionDe(env, lead);
  s.atendida ??= ahora;
  const linea = anotarIngeniero(s, texto, ahora);
  await entregar(env, s, linea.texto); // si falla, no se guarda: el panel muestra el error
  await repo.guardar(s, ahora);
  return linea;
}

/** Lo que el chat web aún no ha mostrado: tus mensajes posteriores a `desde`. */
export function nuevosParaLaWeb(s: Sesion, desde: number): { mensajes: string[]; ultimo: number; atendida: boolean } {
  const nuevos = (s.transcripcion ?? []).filter((l) => l.de === "ingeniero" && l.en > desde);
  return { mensajes: nuevos.map((l) => l.texto), ultimo: nuevos.at(-1)?.en ?? desde, atendida: Boolean(s.atendida) };
}
