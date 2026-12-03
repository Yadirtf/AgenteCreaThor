// El chat web pregunta aquí si el ingeniero le escribió (mientras atiende a mano).
import { nuevosParaLaWeb } from "../chat/control";
import { RepositorioSesiones } from "../datos/sesiones";
import { json } from "../http/respuestas";
import type { Contexto } from "../http/rutas";

const SESION_VALIDA = /^[a-f0-9]{32}$/; // ids de 128 bits: solo quien abrió el chat lo conoce

export async function mensajesNuevos({ env, url, params }: Contexto): Promise<Response> {
  if (!SESION_VALIDA.test(params.sesion ?? "")) return json({ detail: "Sesión inválida" }, 404);
  const s = await new RepositorioSesiones(env.DB).obtener(params.sesion!);
  if (!s) return json({ mensajes: [], ultimo: 0, atendida: false }, 200, { "Cache-Control": "no-store" });
  const desde = Number(url.searchParams.get("desde")) || 0;
  return json(nuevosParaLaWeb(s, desde), 200, { "Cache-Control": "no-store" });
}
