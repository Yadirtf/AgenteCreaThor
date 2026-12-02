// Página pública de la cotización (/c/<token>) y su PDF (/c/<token>/<archivo>.pdf).
import { generarPdf } from "../avisos/pdf";
import { cotizacionPorEnlace, type CotizacionPublica } from "../datos/cotizaciones";
import { nombrePdf } from "../dominio/texto";
import { html as respuestaHtml } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { noEncontrada, paginaCotizacion } from "./vista_cotizacion";
import { documento } from "./plantilla";

const CACHE_PDF_S = 3600;

export async function verCotizacion({ env, params, url }: Contexto): Promise<Response> {
  const c = await cotizacionPorEnlace(env.DB, params.token ?? "");
  if (!c) return respuestaHtml(documento(noEncontrada()), 404);
  return respuestaHtml(documento(paginaCotizacion(c, url.origin)));
}

/** El PDF se genera una vez y queda en la caché del borde (generarlo cuesta CPU). */
export async function descargarPdf({ env, params, req, ctx }: Contexto): Promise<Response> {
  const cache = caches.default;
  const clave = new Request(new URL(req.url).toString(), { method: "GET" });
  const guardado = await cache.match(clave);
  if (guardado) return guardado;
  const c = await cotizacionPorEnlace(env.DB, params.token ?? "");
  if (!c || params.archivo !== nombrePdf(c.id)) return new Response("No encontrado", { status: 404 });
  const pdf = await generarPdf(comoEvento(c));
  const respuesta = new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nombrePdf(c.id)}"`,
      "Cache-Control": `private, max-age=${CACHE_PDF_S}`,
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
  ctx.waitUntil(cache.put(clave, respuesta.clone()));
  return respuesta;
}

/** El PDF se arma desde el evento original; aquí se reconstruye con lo guardado. */
function comoEvento(c: CotizacionPublica) {
  return {
    evento_id: c.id,
    tipo: "cotizacion.generada" as const,
    lead_id: c.lead_id,
    ocurrido_en: c.creada_en,
    datos: {
      cotizacion_id: c.id,
      servicio: c.servicio_id,
      servicio_nombre: c.servicio_nombre,
      precio_min_cop: c.precio_min_cop,
      precio_max_cop: c.precio_max_cop,
      semanas: c.semanas,
      reglas_aplicadas: c.reglas_aplicadas,
      requiere_revision_humana: c.requiere_revision,
    },
  };
}
