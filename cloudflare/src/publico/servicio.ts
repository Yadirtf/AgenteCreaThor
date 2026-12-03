// Página pública de un servicio (/servicios/<id>): se arma con el catálogo vivo, así el
// precio «desde» siempre coincide con lo que cotiza la asesora.
import { RepositorioServicios } from "../datos/servicios";
import { formatearCop } from "../dominio/texto";
import { html as respuestaHtml } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { contenidoDe } from "./contenido_servicios";
import { documento, html } from "./plantilla";

export async function verServicio({ env, params, url }: Contexto): Promise<Response> {
  const servicio = (await new RepositorioServicios(env.DB).catalogo()).obtener(params.id ?? "");
  if (!servicio) return Response.redirect(`${url.origin}/#servicios`, 302);
  const c = contenidoDe(servicio.categoria);
  const canonico = `${url.origin}/servicios/${servicio.id}`;
  const datosEstructurados = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: servicio.nombre,
        description: servicio.descripcion,
        provider: { "@type": "ProfessionalService", name: "CreaThor", url: url.origin },
        areaServed: ["Colombia", "Latinoamérica"],
        offers: { "@type": "Offer", priceCurrency: "COP", price: servicio.precio_base_cop, description: "Precio desde" },
      },
      { "@type": "FAQPage", mainEntity: c.preguntas.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  }).replace(/</g, "\\u003c");

  const cuerpo = html`
<header class="cabecera"><div class="envoltura cabecera-fila">
  <a class="marca" href="/" aria-label="CreaThor, inicio"><img src="/img/emblema-256.png" alt="" width="40" height="40"><span>Crea<b>Thor</b></span></a>
  <nav class="menu" aria-label="Principal"><a href="/#servicios">Servicios</a><a href="/preguntas.html">Preguntas</a><a href="/agendar.html">Agendar</a></nav>
  <a class="btn btn-oro btn-chico" href="/#chat">Cotizar ahora</a>
</div></header>
<main>
  <section class="srv-heroe"><div class="envoltura srv-heroe-rejilla">
    <div>
      <p class="antetitulo">Servicio</p>
      <h1>${servicio.nombre}</h1>
      <p class="bajada">${c.promesa} ${servicio.descripcion}</p>
      <div class="acciones">
        <a class="btn btn-oro" href="/cotizar.html?servicio=${servicio.id}">Ver mi precio en 1 minuto</a>
        <a class="btn btn-contorno" href="/agendar.html">Agendar una reunión</a>
      </div>
    </div>
    <aside class="srv-precio">
      <span class="etiqueta">Desde</span>
      <strong>${formatearCop(servicio.precio_base_cop)}</strong>
      <span>COP · unas ${servicio.semanas_estimadas} semanas</span>
      <p>El precio final depende de lo que necesites y se explica punto por punto.</p>
    </aside>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">Qué incluye</p>
    <h2>Todo lo necesario para salir a producción</h2>
    <ul class="srv-incluye">${c.incluye.map((x) => html`<li>${x}</li>`)}</ul>
    ${servicio.casos_de_uso.length ? html`<p class="srv-casos">Ideal para: ${servicio.casos_de_uso.slice(0, 8).map((x) => html`<span>${x}</span>`)}</p>` : ""}
  </div></section>

  <section class="seccion seccion-suave"><div class="envoltura">
    <p class="antetitulo">Preguntas frecuentes</p>
    <h2>Lo que más nos preguntan</h2>
    <div class="faq">${c.preguntas.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div>
  </div></section>

  <section class="llamado srv-llamado"><div class="envoltura llamado-caja">
    <img src="/img/emblema-256.png" alt="" width="88" height="88">
    <div><h2>¿Hablamos de tu proyecto?</h2><p>Recibe un precio orientativo en minutos, sin compromiso.</p></div>
    <div class="llamado-acciones"><a class="btn btn-oro" href="/#chat">Cotizar mi proyecto</a></div>
  </div></section>
</main>
<footer class="pie"><div class="envoltura pie-fila">
  <span class="marca marca-pie"><img src="/img/emblema-256.png" alt="" width="28" height="28"><span>Crea<b>Thor</b></span></span>
  <p>Ingeniería de software · Putumayo, Colombia · <a href="/privacidad.html">Privacidad</a></p>
</div></footer>`;

  const pagina = documento({
    titulo: `${servicio.nombre} desde ${formatearCop(servicio.precio_base_cop)} · CreaThor`,
    descripcion: `${servicio.descripcion} Desde ${formatearCop(servicio.precio_base_cop)} COP, unas ${servicio.semanas_estimadas} semanas. Cotiza en minutos.`,
    estilos: ["/sitio.css", "/servicio.css"],
    imagen: `${url.origin}/img/compartir.jpg`,
    indexar: true,
    canonico,
    jsonLd: datosEstructurados,
    cuerpo,
  });
  return respuestaHtml(pagina, 200, { "X-Robots-Tag": "all", "Cache-Control": "public, max-age=300" });
}
