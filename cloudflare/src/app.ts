// Arma las piezas del Worker para una invocación (equivale a los __main__.py de cada servicio).
import { CanalLogs, CanalTelegram, Telegram, type Canal } from "./avisos/canal";
import { Procesador } from "./avisos/procesador";
import { Seguidor } from "./avisos/seguimiento";
import { Enrutador } from "./chat/enrutador";
import { Flujo } from "./chat/flujo";
import { ClienteLLM } from "./chat/llm/cliente";
import { Conversador } from "./chat/llm/conversador";
import { Ejecutor } from "./chat/llm/ejecutor";
import { Respuesta } from "./chat/respuesta";
import { anotar, leadId, nuevaSesion, type Sesion } from "./chat/sesion";
import { AgendaSeguimientos, Contadores, RegistroIdempotencia } from "./datos/avisos";
import { contar } from "./datos/metricas";
import { RepositorioSesiones } from "./datos/sesiones";
import type { Evento, Publicador } from "./dominio/eventos";
import { numero, sitio, valor, type Env } from "./entorno";
import { enlaceFicha } from "./asistente/ficha_texto";
import { botonesSeguimiento } from "./asistente/recordatorio";
import { nombrePdf } from "./dominio/texto";
import { Herramientas, type CotizacionEmitida } from "./herramientas";

export function canalAvisos(env: Env): Canal {
  const token = valor(env.TELEGRAM_TOKEN);
  const chat = valor(env.TELEGRAM_CHAT_ID);
  return token && chat ? new CanalTelegram(new Telegram(token), chat) : new CanalLogs();
}

export function seguidor(env: Env): Seguidor {
  return new Seguidor(new AgendaSeguimientos(env.DB), canalAvisos(env), numero(env.SEGUIMIENTO_HORAS, 48) * 3_600_000, Date.now, (lead) =>
    botonesSeguimiento(env, lead, sitio(env)),
  );
}

export function procesador(env: Env): Procesador {
  return new Procesador(canalAvisos(env), new RegistroIdempotencia(env.DB), seguidor(env));
}

/** Kafka → Cloudflare Queues. Sin cola configurada, el aviso se procesa en segundo plano. */
export function publicador(env: Env, ctx: ExecutionContext): Publicador {
  return {
    async publicar(evento: Evento) {
      if (env.AVISOS) {
        await env.AVISOS.send(evento);
        return;
      }
      ctx.waitUntil(procesador(env).manejar(evento).catch((e) => console.error("aviso fallido", String(e))));
    },
  };
}

export function herramientas(env: Env, ctx: ExecutionContext): Herramientas {
  return new Herramientas(env.DB, publicador(env, ctx));
}

export function enrutador(env: Env, h: Herramientas): Enrutador {
  const flujo = new Flujo(h);
  const clave = valor(env.LLM_API_KEY);
  if (!clave) return new Enrutador(flujo);
  const llm = new ClienteLLM(clave, valor(env.LLM_MODELO) || "openai/gpt-4o-mini", valor(env.LLM_URL) || undefined);
  const conversador = new Conversador(llm, new Ejecutor(h), valor(env.NOMBRE_ASESORA) || "Sofía");
  const tope = numero(env.LLM_MAX_DIARIO, 300);
  const contadores = new Contadores(env.DB);
  const hayCupo = async () => {
    if (tope <= 0) return true;
    const hoy = new Date().toISOString().slice(0, 10);
    return (await contadores.incrementar(`llm:${hoy}`, Date.now() + 2 * 86_400_000)) <= tope;
  };
  return new Enrutador(flujo, conversador, hayCupo);
}

export interface Entrada {
  sesionId: string | null;
  texto: string;
  canal: "web" | "whatsapp" | "telegram";
  telefono?: string;
  /** Si no existe la sesión, crearla con este id (canales con id estable por contacto). */
  crearConId?: boolean;
  /** Contacto del canal (chat de Telegram o número de WhatsApp) para responder a mano desde el panel. */
  contacto?: string;
  /** Dirección pública del sitio (https://…): arma los enlaces de la cotización. */
  origen: string;
  /** «en» si escribe desde la versión en inglés del sitio. */
  idioma?: "es" | "en";
}

/** Cotización lista para entregar al cliente: página pública y PDF. */
export interface CotizacionEntregable {
  id: string;
  servicio: string;
  precio_min_cop: number;
  precio_max_cop: number;
  semanas: number;
  url: string;
  pdf: string;
}

export interface Salida {
  sesion_id: string;
  mensajes: string[];
  opciones: string[];
  cotizacion?: CotizacionEntregable;
  /** true: te está atendiendo el ingeniero (la asesora no responde). */
  atendida?: boolean;
}

export function entregable(c: CotizacionEmitida, origen: string): CotizacionEntregable {
  const url = `${origen}/c/${c.enlace}`;
  return {
    id: c.id,
    servicio: c.servicio,
    precio_min_cop: c.precio_min_cop,
    precio_max_cop: c.precio_max_cop,
    semanas: c.semanas,
    url,
    pdf: `${url}/${nombrePdf(c.id)}`,
  };
}

/** Un turno de conversación: carga la sesión, responde y la guarda. */
export async function conversar(env: Env, ctx: ExecutionContext, e: Entrada): Promise<Salida> {
  const repo = new RepositorioSesiones(env.DB);
  const previa = e.sesionId && /^[A-Za-z0-9_-]{8,64}$/.test(e.sesionId) ? await repo.obtener(e.sesionId) : null;
  if (!previa) ctx.waitUntil(contar(env.DB, `conversaciones:${e.canal}`).catch(() => {}));
  else if (e.texto.trim()) ctx.waitUntil(contar(env.DB, `mensajes:${e.canal}`).catch(() => {}));
  const sesion = previa ?? (e.crearConId && e.sesionId ? nuevaSesion(e.sesionId) : nuevaSesion());
  sesion.datos.canal ??= e.canal;
  if (e.telefono) sesion.datos.telefono ??= e.telefono;
  if (e.contacto) sesion.datos.contacto ??= e.contacto;
  if (e.idioma === "en") sesion.datos.idioma ??= "en";
  if (sesion.atendida) return esperarAlIngeniero(env, ctx, repo, sesion, e.texto);
  const h = herramientas(env, ctx);
  let respuesta: Respuesta;
  try {
    respuesta = await enrutador(env, h).responder(sesion, e.texto);
  } catch (error) {
    console.error("fallo en la conversación", String(error));
    respuesta = new Respuesta().decir("Se me cortó la conexión un momento. ¿Me lo repites?");
  }
  sesion.mostradas = respuesta.opciones;
  anotar(sesion, e.texto, respuesta.mensajes);
  await repo.guardar(sesion);
  const ultima = h.emitidas.at(-1);
  return {
    sesion_id: sesion.id,
    mensajes: respuesta.mensajes,
    opciones: respuesta.opciones,
    ...(ultima ? { cotizacion: entregable(ultima, e.origen) } : {}),
  };
}

/** Con el control tomado: se guarda el mensaje y se avisa al ingeniero; la asesora no responde. */
async function esperarAlIngeniero(env: Env, ctx: ExecutionContext, repo: RepositorioSesiones, sesion: Sesion, texto: string): Promise<Salida> {
  if (texto.trim()) {
    anotar(sesion, texto, []);
    const nombre = typeof sesion.datos.nombre === "string" ? sesion.datos.nombre : "Un cliente";
    const panel = enlaceFicha(sitio(env), leadId(sesion));
    ctx.waitUntil(canalAvisos(env).enviar(`💬 ${nombre}: ${texto.trim().slice(0, 500)}
Responde en el panel: ${panel}`).catch(() => {}));
  }
  await repo.guardar(sesion);
  return { sesion_id: sesion.id, mensajes: [], opciones: [], atendida: true };
}

/** Límite de mensajes por IP y minuto (frena abusos y costos del LLM). */
export async function dentroDelLimite(env: Env, clave: string, maximo = 30): Promise<boolean> {
  const minuto = Math.floor(Date.now() / 60_000);
  const cuenta = await new Contadores(env.DB).incrementar(`ip:${clave}:${minuto}`, (minuto + 2) * 60_000);
  return cuenta <= maximo;
}
