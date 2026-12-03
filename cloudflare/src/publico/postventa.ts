// Formularios del portal: soporte y reseña. Responden con una redirección al portal (sin JavaScript).
import { canalAvisos, dentroDelLimite } from "../app";
import { enlaceFicha } from "../asistente/ficha_texto";
import { RepositorioResenas, RepositorioSoporte } from "../datos/postventa";
import { RepositorioProyectos } from "../datos/proyectos";
import { TIPOS_SOLICITUD, leerResena, leerSolicitud } from "../dominio/postventa";
import type { Proyecto } from "../dominio/proyecto";
import { sitio } from "../entorno";
import { envioPropio, json } from "../http/respuestas";
import type { Contexto } from "../http/rutas";

const volver = (p: Proyecto, resultado: string, ancla: string) =>
  new Response(null, { status: 303, headers: { Location: `/proyecto/${p.enlace}?r=${resultado}#${ancla}`, "Cache-Control": "no-store" } });

async function leer(c: Contexto): Promise<{ p: Proyecto; form: FormData } | Response> {
  if (!envioPropio(c.req)) return new Response("Origen no permitido", { status: 403 });
  const p = await new RepositorioProyectos(c.env.DB).porEnlace(c.params.token ?? "");
  if (!p) return new Response("No encontrado", { status: 404 });
  if (!(await dentroDelLimite(c.env, `portal:${p.id}`, 4))) return new Response("Demasiados envíos; espera un minuto.", { status: 429 });
  const form = await c.req.formData().catch(() => new FormData());
  return { p, form };
}

const panelProyecto = (base: string, id: string) => `${base}/admin/#/proyectos/${encodeURIComponent(id)}`;

export async function pedirSoporte(c: Contexto): Promise<Response> {
  const leido = await leer(c);
  if (leido instanceof Response) return leido;
  const { p, form } = leido;
  const datos = leerSolicitud(form);
  if (typeof datos === "string") return volver(p, "error-soporte", "soporte");
  const s = await new RepositorioSoporte(c.env.DB).crear({ ...datos, proyecto_id: p.id, lead_id: p.lead_id });
  const texto = `${s.urgente ? "🚨" : "🛟"} Soporte · ${p.nombre}\n${TIPOS_SOLICITUD[s.tipo]}${s.urgente ? " (urgente)" : ""}: ${s.texto.slice(0, 600)}`;
  const base = sitio(c.env);
  c.ctx.waitUntil(
    canalAvisos(c.env)
      .enviar(texto, [[{ texto: "Responder en el panel", url: panelProyecto(base, p.id) }, { texto: "Ver cliente", url: enlaceFicha(base, p.lead_id) }]])
      .catch(() => {}),
  );
  return volver(p, "soporte", "soporte");
}

export async function dejarResena(c: Contexto): Promise<Response> {
  const leido = await leer(c);
  if (leido instanceof Response) return leido;
  const { p, form } = leido;
  const datos = leerResena(form);
  if (typeof datos === "string") return volver(p, "error-resena", "resena");
  await new RepositorioResenas(c.env.DB).guardar({ ...datos, proyecto_id: p.id, lead_id: p.lead_id });
  const texto = `⭐ ${"★".repeat(datos.estrellas)} · ${datos.autor} dejó una reseña de ${p.nombre}:\n«${datos.texto}»\n${datos.permite_publicar ? "Publícala desde su proyecto en el panel." : "Pidió no publicarla."}`;
  c.ctx.waitUntil(canalAvisos(c.env).enviar(texto).catch(() => {}));
  return volver(p, "resena", "resena");
}

export async function resenasPublicas({ env }: Contexto): Promise<Response> {
  const resenas = await new RepositorioResenas(env.DB).publicas();
  return json({ resenas }, 200, { "Cache-Control": "public, max-age=300" });
}
