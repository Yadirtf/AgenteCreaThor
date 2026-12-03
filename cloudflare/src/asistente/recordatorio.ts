// Seguimiento al cliente con tu visto bueno: el aviso de las 48 h trae botones para escribirle
// de tu parte (Telegram o WhatsApp) o abrir WhatsApp con el mensaje listo si llegó por la web.
import type { Boton } from "../avisos/canal";
import { entregarPorCanal } from "../chat/control";
import { RegistroIdempotencia } from "../datos/avisos";
import { Bandeja } from "../datos/bandeja";
import { RepositorioSesiones } from "../datos/sesiones";
import type { Env } from "../entorno";
import { enlaceFicha } from "./ficha_texto";

export const PREFIJO = "rec:";

interface LeadCorto {
  nombre: string;
  telefono: string;
  servicio: string;
  enlace: string;
}

async function leer(db: D1Database, leadId: string): Promise<LeadCorto | null> {
  const f = await db
    .prepare("SELECT nombre, telefono, ultima_cotizacion FROM leads WHERE id = ?")
    .bind(leadId)
    .first<{ nombre: string; telefono: string; ultima_cotizacion: string }>();
  if (!f) return null;
  const c = JSON.parse(f.ultima_cotizacion || "{}") as Record<string, unknown>;
  return { nombre: f.nombre, telefono: f.telefono, servicio: String(c.servicio_nombre ?? c.servicio ?? "tu proyecto"), enlace: String(c.enlace ?? "") };
}

const primerNombre = (n: string) => n.trim().split(/\s+/)[0] || "";

/** El mensaje que recibe el cliente: corto, personal y con el siguiente paso a un toque. */
export function mensajeRecordatorio(l: LeadCorto, sitio: string): string {
  const hola = primerNombre(l.nombre) ? `Hola, ${primerNombre(l.nombre)} 👋` : "Hola 👋";
  const lineas = [
    `${hola} Soy Yadir, el ingeniero de CreaThor.`,
    `Hace un par de días cotizaste ${l.servicio} con nosotros. ¿Lo revisamos juntos en una llamada corta? Sin compromiso.`,
    "",
    `Elige tu horario aquí: ${sitio}/agendar.html`,
  ];
  if (l.enlace) lineas.push(`Tu cotización: ${sitio}/c/${l.enlace}`);
  return lineas.join("\n");
}

/** Un número colombiano de 10 dígitos (3xx…) se completa con el 57 para wa.me. */
export function numeroWhatsapp(telefono: string): string {
  const d = telefono.replace(/\D/g, "");
  return d.length === 10 && d.startsWith("3") ? `57${d}` : d;
}

/** Botones del aviso de seguimiento según cómo se pueda llegar a ese cliente. */
export async function botonesSeguimiento(env: Env, leadId: string, sitio: string): Promise<Boton[][]> {
  const l = await leer(env.DB, leadId);
  if (!l) return [];
  const contacto = await new RepositorioSesiones(env.DB).contactoDe(leadId);
  const filas: Boton[][] = [];
  if (contacto?.contacto && (contacto.canal === "telegram" || contacto.canal === "whatsapp")) {
    filas.push([{ texto: `✉️ Escribirle por ${contacto.canal === "telegram" ? "Telegram" : "WhatsApp"}`, dato: `${PREFIJO}${leadId}` }]);
  } else if (numeroWhatsapp(l.telefono).length >= 11) {
    const texto = encodeURIComponent(mensajeRecordatorio(l, sitio));
    filas.push([{ texto: "💬 Abrir WhatsApp con el mensaje listo", url: `https://wa.me/${numeroWhatsapp(l.telefono)}?text=${texto}` }]);
  }
  filas.push([{ texto: "Ver ficha", url: enlaceFicha(sitio, leadId) }]);
  return filas;
}

/** Envía el recordatorio (una sola vez por día y cliente). Devuelve el resultado para mostrarte. */
export async function enviarRecordatorio(env: Env, leadId: string, sitio: string, ahora = new Date()): Promise<string> {
  const l = await leer(env.DB, leadId);
  if (!l) return "Ese cliente ya no existe.";
  const contacto = await new RepositorioSesiones(env.DB).contactoDe(leadId);
  const registro = new RegistroIdempotencia(env.DB);
  const clave = `${PREFIJO}${leadId}:${ahora.toISOString().slice(0, 10)}`;
  if (await registro.yaProcesado(clave)) return "Ya le escribiste hoy.";
  try {
    if (!(await entregarPorCanal(env, contacto?.canal, contacto?.contacto, mensajeRecordatorio(l, sitio)))) {
      return "Este cliente no tiene un chat abierto conmigo. Escríbele desde la ficha.";
    }
  } catch (error) {
    console.error("recordatorio fallido", String(error));
    // WhatsApp solo permite escribir dentro de las 24 h siguientes al último mensaje del cliente.
    return contacto?.canal === "whatsapp"
      ? "WhatsApp no dejó enviarlo: pasaron más de 24 h desde su último mensaje. Escríbele desde tu WhatsApp."
      : "No se pudo enviar. Inténtalo de nuevo en un momento.";
  }
  await registro.marcar(clave);
  await new Bandeja(env.DB).agregarNota(leadId, `📨 Le escribí para retomar la cotización (por ${contacto?.canal}).`, ahora);
  return `✅ Listo, le escribí a ${primerNombre(l.nombre) || "tu cliente"} por ${contacto?.canal === "telegram" ? "Telegram" : "WhatsApp"}.`;
}
