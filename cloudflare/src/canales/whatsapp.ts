// Webhook de la API oficial de WhatsApp Cloud (Meta). Baileys necesita una conexión
// permanente y archivos de sesión, algo que un Worker no mantiene; la API oficial sí
// funciona por webhook. Alternativa sin Meta: dejar el puente Baileys de /whatsapp en tu PC
// con GATEWAY_URL apuntando a este Worker (usa el mismo /api/chat).
import { idDeContacto } from "../chat/sesion";
import { conversar, dentroDelLimite } from "../app";
import { RepositorioSesiones } from "../datos/sesiones";
import { valor, type Env } from "../entorno";
import { leyendaCotizacion } from "./entrega";
import { conOpciones, crearFiltro, resolverOpcion } from "./formato";
import { iguales } from "./telegram";

interface CuerpoMeta {
  entry?: { changes?: { value?: { messages?: { from?: string; type?: string; text?: { body?: string } }[] } }[] }[];
}

/** GET de verificación que hace Meta al registrar el webhook. */
export function verificarWhatsapp(url: URL, env: Env): Response {
  const esperado = valor(env.WHATSAPP_VERIFY_TOKEN);
  const ok = esperado && url.searchParams.get("hub.mode") === "subscribe" && iguales(url.searchParams.get("hub.verify_token") ?? "", esperado);
  return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("Prohibido", { status: 403 });
}

async function firmaValida(cuerpo: string, firma: string, secreto: string): Promise<boolean> {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(cuerpo)));
  const esperado = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return iguales(firma, esperado);
}

export async function webhookWhatsapp(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const secreto = valor(env.WHATSAPP_APP_SECRET);
  if (!secreto || !valor(env.WHATSAPP_TOKEN) || !valor(env.WHATSAPP_PHONE_ID)) return new Response("No configurado", { status: 404 });
  const cuerpo = await req.text();
  if (!(await firmaValida(cuerpo, req.headers.get("X-Hub-Signature-256") ?? "", secreto))) return new Response("Firma inválida", { status: 403 });
  let datos: CuerpoMeta;
  try {
    datos = JSON.parse(cuerpo) as CuerpoMeta;
  } catch {
    return new Response("ok");
  }
  const permitido = crearFiltro(valor(env.WHATSAPP_PERMITIDOS));
  const origen = new URL(req.url).origin;
  for (const entrada of datos.entry ?? [])
    for (const cambio of entrada.changes ?? [])
      for (const m of cambio.value?.messages ?? []) {
        if (!m.from || !permitido(m.from)) continue;
        const texto = m.type === "text" ? (m.text?.body ?? "").trim() : "";
        ctx.waitUntil(atender(env, ctx, m.from, texto, origen).catch((e) => console.error("whatsapp", String(e))));
      }
  return new Response("ok"); // Meta reintenta si no recibe 200 rápido
}

async function atender(env: Env, ctx: ExecutionContext, numero: string, texto: string, origen: string): Promise<void> {
  if (!texto) return enviar(env, numero, ["Por ahora solo puedo leer mensajes de texto 🙏 ¿Me lo escribes?"]);
  if (!(await dentroDelLimite(env, `wa:${numero}`, 20))) return;
  const sesionId = await idDeContacto("whatsapp", numero);
  const previa = await new RepositorioSesiones(env.DB).obtener(sesionId);
  const r = await conversar(env, ctx, {
    sesionId,
    texto: resolverOpcion(texto, previa?.mostradas ?? []),
    canal: "whatsapp",
    telefono: `+${numero}`,
    crearConId: true,
    contacto: numero,
    origen,
  });
  await enviar(env, numero, conOpciones(r.mensajes, r.opciones));
  if (r.cotizacion) {
    const nombre = r.cotizacion.pdf.slice(r.cotizacion.pdf.lastIndexOf("/") + 1);
    await mandar(env, { to: numero, type: "document", document: { link: r.cotizacion.pdf, filename: nombre, caption: leyendaCotizacion(r.cotizacion) } });
  }
}

/** Envía textos por la API oficial (también lo usa el panel al responder a mano). */
export async function enviar(env: Env, numero: string, mensajes: string[]): Promise<void> {
  for (const texto of mensajes) await mandar(env, { to: numero, type: "text", text: { body: texto.slice(0, 4096) } });
}

async function mandar(env: Env, mensaje: Record<string, unknown>): Promise<void> {
  const version = valor(env.WHATSAPP_GRAPH_VERSION) || "v23.0";
  const r = await fetch(`https://graph.facebook.com/${version}/${valor(env.WHATSAPP_PHONE_ID)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${valor(env.WHATSAPP_TOKEN)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...mensaje }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`WhatsApp respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
}
