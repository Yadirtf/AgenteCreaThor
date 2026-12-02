// Portafolio público: página /portafolio y JSON para la sección de la portada.
import { RepositorioPortafolio, type Caso } from "../datos/portafolio";
import { html as respuestaHtml, json } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { documento, html } from "./plantilla";

export async function casosPublicados({ env }: Contexto): Promise<Response> {
  const casos = (await new RepositorioPortafolio(env.DB).todos(true)).map(({ publicado: _p, ...c }) => c);
  return json({ casos }, 200, { "Cache-Control": "public, max-age=300" });
}

const tarjeta = (c: Caso) => html`
<article class="caso">
  ${c.sector ? html`<p class="caso-sector">${c.sector}</p>` : ""}
  <h2>${c.titulo}</h2>
  <dl>
    ${c.problema ? html`<dt>El reto</dt><dd>${c.problema}</dd>` : ""}
    ${c.solucion ? html`<dt>Lo que hicimos</dt><dd>${c.solucion}</dd>` : ""}
  </dl>
  ${c.resultado ? html`<p class="caso-resultado">${c.resultado}</p>` : ""}
  ${c.enlace ? html`<a class="caso-enlace" href="${c.enlace}" target="_blank" rel="noopener">Ver el proyecto →</a>` : ""}
</article>`;

export async function verPortafolio({ env, url }: Contexto): Promise<Response> {
  const casos = await new RepositorioPortafolio(env.DB).todos(true);
  const cuerpo = html`
<header class="cabecera"><div class="envoltura cabecera-fila">
  <a class="marca" href="/" aria-label="CreaThor, inicio"><img src="/img/emblema-256.png" alt="" width="40" height="40"><span>Crea<b>Thor</b></span></a>
  <a class="btn btn-oro btn-chico cabecera-cta" href="/#chat">Cotizar ahora</a>
</div></header>
<section class="legal-cabecera"><div class="envoltura">
  <p class="antetitulo">Portafolio</p>
  <h1>Proyectos que ya están funcionando</h1>
  <p>Negocios reales que hoy trabajan con software hecho a su medida.</p>
</div></section>
<main class="portafolio">
  ${casos.length
    ? casos.map(tarjeta)
    : html`<article class="caso caso-vacio"><h2>Estamos preparando los casos</h2><p>Mientras tanto, pídele a la asesora ejemplos de proyectos parecidos al tuyo.</p><a class="btn btn-oro" href="/#chat">Hablar con la asesora</a></article>`}
</main>
<footer class="pie"><div class="envoltura pie-fila">
  <span class="marca marca-pie"><img src="/img/emblema-256.png" alt="" width="28" height="28"><span>Crea<b>Thor</b></span></span>
  <p>Ingeniería de software · Putumayo, Colombia · <a href="/privacidad.html">Privacidad</a></p>
</div></footer>`;
  return respuestaHtml(
    documento({
      titulo: "Portafolio · CreaThor",
      descripcion: "Casos de éxito de CreaThor: apps y sistemas a la medida que ya están funcionando.",
      estilos: ["/sitio.css", "/legal.css", "/portafolio.css"],
      imagen: `${url.origin}/img/compartir.jpg`,
      indexar: casos.length > 0,
      canonico: `${url.origin}/portafolio`,
      cuerpo,
    }),
    200,
    { "X-Robots-Tag": casos.length ? "all" : "noindex", "Cache-Control": "public, max-age=300" },
  );
}
