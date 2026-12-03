// CreaThor en un solo Cloudflare Worker.
//   fetch     → sitio estático, /api/chat, panel /admin, cotización pública /c/…, webhooks
//   queue     → avisos al ingeniero (antes: consumidor Kafka de ms-notificaciones)
//   scheduled → seguimientos, resumen de las 7 a. m., preparación de reuniones y limpieza (cron cada hora)
import { rutasAdmin } from "./admin/rutas";
import { conversar, dentroDelLimite, procesador } from "./app";
import { tareasProgramadas } from "./asistente/programadas";
import { verificarWhatsapp, webhookWhatsapp } from "./canales/whatsapp";
import { webhookTelegram } from "./canales/telegram";
import type { Evento } from "./dominio/eventos";
import { valor, type Env } from "./entorno";
import { json, leerJson, mismoOrigen } from "./http/respuestas";
import { Rutas, type Contexto } from "./http/rutas";
import { espacios, reservar } from "./publico/agendar";
import { mensajesNuevos } from "./publico/chat_nuevos";
import { enviarCotizacion, estimarPublico, opcionesCotizador } from "./publico/cotizar";
import { descargarPdf, verCotizacion } from "./publico/cotizacion";
import { casosPublicados, verPortafolio } from "./publico/portafolio";
import { verCiudad, verQueNecesito } from "./publico/descubrir";
import { responderPropuesta, verPropuesta } from "./publico/propuesta";
import { dejarResena, pedirSoporte, resenasPublicas } from "./publico/postventa";
import { verProyecto } from "./publico/proyecto";
import { verServicio, verServicioEn } from "./publico/servicio";

async function chat({ req, env, ctx, url }: Contexto): Promise<Response> {
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await dentroDelLimite(env, ip))) return json({ detail: "Demasiados mensajes" }, 429);
  const cuerpo = await leerJson(req);
  if (!cuerpo) return json({ detail: "JSON inválido" }, 400);
  const texto = typeof cuerpo.texto === "string" ? cuerpo.texto : "";
  const sesionId = typeof cuerpo.sesion_id === "string" ? cuerpo.sesion_id : null;
  const canal = cuerpo.canal === "whatsapp" ? "whatsapp" : "web";
  const telefono = typeof cuerpo.telefono === "string" ? cuerpo.telefono : "";
  if (texto.length > 1000 || (sesionId?.length ?? 0) > 64 || !/^\+?\d{0,20}$/.test(telefono)) {
    return json({ detail: "Mensaje inválido" }, 422);
  }
  const idioma = cuerpo.idioma === "en" ? "en" : "es";
  return json(await conversar(env, ctx, { sesionId, texto, canal, telefono, origen: url.origin, idioma }));
}

const rutas = rutasAdmin(new Rutas())
  .agregar("POST", "/api/chat", chat)
  .agregar("GET", "/api/chat/:sesion/nuevos", mensajesNuevos)
  .agregar("GET", "/health", ({ env }) =>
    json({ estado: "ok", chat: valor(env.LLM_API_KEY) ? "llm" : "guiado", avisos: env.AVISOS ? "cola" : "directo", panel: valor(env.ADMIN_CLAVE) ? "activo" : "apagado" }),
  )
  .agregar("GET", "/api/agenda/espacios", espacios)
  .agregar("POST", "/api/agenda/reservar", reservar)
  .agregar("GET", "/api/cotizar/opciones", opcionesCotizador)
  .agregar("POST", "/api/cotizar/estimar", estimarPublico)
  .agregar("POST", "/api/cotizar/enviar", enviarCotizacion)
  .agregar("GET", "/servicios/:id", verServicio)
  .agregar("GET", "/en/services/:id", verServicioEn)
  .agregar("GET", "/que-necesito", verQueNecesito)
  .agregar("GET", "/desarrollo-de-software/:id", verCiudad)
  .agregar("GET", "/portafolio", verPortafolio)
  .agregar("GET", "/api/portafolio", casosPublicados)
  .agregar("GET", "/p/:token", verPropuesta)
  .agregar("POST", "/p/:token/responder", responderPropuesta)
  .agregar("GET", "/proyecto/:token", verProyecto)
  .agregar("POST", "/proyecto/:token/soporte", pedirSoporte)
  .agregar("POST", "/proyecto/:token/resena", dejarResena)
  .agregar("GET", "/api/resenas", resenasPublicas)
  .agregar("GET", "/c/:token", verCotizacion)
  .agregar("GET", "/c/:token/:archivo", descargarPdf)
  .agregar("POST", "/telegram/webhook", ({ req, env, ctx }) => webhookTelegram(req, env, ctx))
  .agregar("GET", "/whatsapp/webhook", ({ url, env }) => verificarWhatsapp(url, env))
  .agregar("POST", "/whatsapp/webhook", ({ req, env, ctx }) => webhookWhatsapp(req, env, ctx));

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const respuesta = await rutas.resolver(req, env, ctx);
    if (respuesta) return respuesta;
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

  async scheduled(evento, env): Promise<void> {
    await tareasProgramadas(env, new Date(evento.scheduledTime));
  },
} satisfies ExportedHandler<Env, Evento>;
