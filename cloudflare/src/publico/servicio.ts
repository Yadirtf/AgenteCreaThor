// Página pública de un servicio: /servicios/<id> (español) y /en/services/<id> (inglés).
// Se arma con el catálogo vivo, así el precio «desde» siempre coincide con lo que cotiza la asesora.
import { cabecera, type Idioma } from "./navegacion";
import { RepositorioServicios } from "../datos/servicios";
import type { Servicio } from "../dominio/catalogo";
import { formatearCop } from "../dominio/texto";
import { html as respuestaHtml } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { contenidoDe, contenidoEnDe } from "./contenido_servicios";
import { piePublico } from "./descubrir";
import { documento, html } from "./plantilla";

const rutaEs = (id: string) => `/servicios/${id}`;
const rutaEn = (id: string) => `/en/services/${id}`;

/** Precio en inglés: «COP 4,000,000». */
const copEn = (n: number) => `COP ${Math.trunc(n).toLocaleString("en-US")}`;

interface Textos {
  nombre: string;
  descripcion: string;
  tituloSeo: string;
  promesa: string;
  incluye: string[];
  preguntas: [string, string][];
  precio: string;
}

function textos(servicio: Servicio, idioma: Idioma): Textos {
  if (idioma === "en") {
    const c = contenidoEnDe(servicio.categoria);
    return { ...c, precio: copEn(servicio.precio_base_cop) };
  }
  const c = contenidoDe(servicio.categoria);
  return { ...c, nombre: servicio.nombre, descripcion: servicio.descripcion, precio: formatearCop(servicio.precio_base_cop) };
}

const T = {
  es: {
    antetitulo: "Servicio", desde: "Desde", moneda: "COP", semanas: (n: number) => `unas ${n} semanas`,
    nota: "El precio final depende de lo que necesites y se explica punto por punto.",
    cotizar: "Ver mi precio en 1 minuto", agendar: "Agendar una reunión",
    incluyeA: "Qué incluye", incluyeT: "Todo lo necesario para salir a producción", ideal: "Ideal para:",
    faqA: "Preguntas frecuentes", faqT: "Lo que más nos preguntan",
    llamadoT: "¿Hablamos de tu proyecto?", llamadoP: "Recibe un precio orientativo en minutos, sin compromiso.", llamadoB: "Cotizar mi proyecto",
    chat: "/#chat", area: ["Colombia", "Latinoamérica"],
  },
  en: {
    antetitulo: "Service", desde: "From", moneda: "", semanas: (n: number) => `about ${n} weeks`,
    nota: "The final price depends on what you need, and every adjustment is explained.",
    cotizar: "Get a quote", agendar: "Book a meeting",
    incluyeA: "What's included", incluyeT: "Everything you need to go live", ideal: "",
    faqA: "FAQ", faqT: "Common questions",
    llamadoT: "Let's talk about your project", llamadoP: "Get an estimate in minutes, no commitment.", llamadoB: "Chat with us",
    chat: "/en/#chat", area: ["Colombia", "Latin America", "United States", "Europe"],
  },
};

function pagina(servicio: Servicio, idioma: Idioma, origen: string): string {
  const t = T[idioma];
  const c = textos(servicio, idioma);
  const canonico = `${origen}${idioma === "en" ? rutaEn(servicio.id) : rutaEs(servicio.id)}`;
  const alternos = { es: `${origen}${rutaEs(servicio.id)}`, en: `${origen}${rutaEn(servicio.id)}`, "x-default": `${origen}${rutaEs(servicio.id)}` };
  const datosEstructurados = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: c.nombre,
        serviceType: c.tituloSeo,
        description: c.descripcion,
        url: canonico,
        provider: { "@type": "ProfessionalService", "@id": `${origen}/#empresa`, name: "CreaThor", url: `${origen}/` },
        areaServed: t.area,
        offers: { "@type": "Offer", priceCurrency: "COP", price: servicio.precio_base_cop, description: idioma === "en" ? "Starting price" : "Precio desde" },
      },
      { "@type": "FAQPage", mainEntity: c.preguntas.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  }).replace(/</g, "\\u003c");

  const cotizar = idioma === "en" ? t.chat : `/cotizar?servicio=${servicio.id}`;
  const casos = idioma === "es" && servicio.casos_de_uso.length;
  const cuerpo = html`
${cabecera("servicio", idioma)}
<main>
  <section class="srv-heroe"><div class="envoltura srv-heroe-rejilla">
    <div>
      <p class="antetitulo">${t.antetitulo}</p>
      <h1>${c.tituloSeo}</h1>
      <p class="bajada">${c.promesa} ${c.descripcion}</p>
      <div class="acciones">
        <a class="btn btn-oro" href="${cotizar}">${t.cotizar}</a>
        ${idioma === "es" ? html`<a class="btn btn-contorno" href="/agendar">${t.agendar}</a>` : ""}
      </div>
    </div>
    <aside class="srv-precio">
      <span class="etiqueta">${t.desde}</span>
      <strong>${c.precio}</strong>
      <span>${t.moneda ? `${t.moneda} · ` : ""}${t.semanas(servicio.semanas_estimadas)}</span>
      <p>${t.nota}</p>
    </aside>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">${t.incluyeA}</p>
    <h2>${t.incluyeT}</h2>
    <ul class="srv-incluye">${c.incluye.map((x) => html`<li>${x}</li>`)}</ul>
    ${casos ? html`<p class="srv-casos">${t.ideal} ${servicio.casos_de_uso.slice(0, 12).map((x) => html`<span>${x}</span>`)}</p>` : ""}
  </div></section>

  <section class="seccion seccion-suave"><div class="envoltura">
    <p class="antetitulo">${t.faqA}</p>
    <h2>${t.faqT}</h2>
    <div class="faq">${c.preguntas.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div>
  </div></section>

  <section class="llamado srv-llamado"><div class="envoltura llamado-caja">
    <img src="/img/emblema-256.png" alt="" width="88" height="88">
    <div><h2>${t.llamadoT}</h2><p>${t.llamadoP}</p></div>
    <div class="llamado-acciones"><a class="btn btn-oro" href="${t.chat}">${t.llamadoB}</a></div>
  </div></section>
</main>
${idioma === "es"
  ? piePublico()
  : html`<footer class="pie"><div class="envoltura pie-fila">
  <span class="marca marca-pie"><img src="/img/emblema-256.png" alt="" width="28" height="28"><span>Crea<b>Thor</b></span></span>
  <p>Software engineering · Putumayo, Colombia · <a href="/en/">Home</a> · <a href="${rutaEs(servicio.id)}" hreflang="es" lang="es">Español</a></p>
</div></footer>`}`;

  const titulo =
    idioma === "en"
      ? `${c.tituloSeo} from ${c.precio} · CreaThor`
      : `${c.tituloSeo} desde ${c.precio} · CreaThor`;
  const descripcion =
    idioma === "en"
      ? `${c.promesa} From ${c.precio}, ${t.semanas(servicio.semanas_estimadas)}. Get a quote in minutes.`
      : `${c.promesa} ${c.descripcion} Desde ${c.precio} COP, unas ${servicio.semanas_estimadas} semanas. Cotiza en minutos.`;

  return documento({
    titulo,
    descripcion,
    estilos: ["/sitio.css", "/servicio.css"],
    imagen: `${origen}/img/compartir.jpg`,
    indexar: true,
    idioma,
    canonico,
    alternos,
    jsonLd: datosEstructurados,
    cuerpo,
  });
}

async function responder({ env, params, url }: Contexto, idioma: Idioma): Promise<Response> {
  const servicio = (await new RepositorioServicios(env.DB).catalogo()).obtener(params.id ?? "");
  if (!servicio) return Response.redirect(`${url.origin}${idioma === "en" ? "/en/#servicios" : "/#servicios"}`, 302);
  return respuestaHtml(pagina(servicio, idioma, url.origin), 200, { "X-Robots-Tag": "all", "Cache-Control": "public, max-age=300" });
}

export const verServicio = (ctx: Contexto) => responder(ctx, "es");
export const verServicioEn = (ctx: Contexto) => responder(ctx, "en");
