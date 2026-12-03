// Páginas pensadas para que la gente encuentre CreaThor en Google:
//   /que-necesito                    → «no sé cómo se llama lo que necesito»
//   /desarrollo-de-software/<ciudad> → búsquedas locales (Mocoa, Villagarzón, Putumayo)
// No dependen de la base de datos, así que se responden aunque D1 falle.
import { cabecera } from "./navegacion";
import { html as respuestaHtml } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { CIUDADES, COMO_LO_BUSCAN, NECESIDADES, PREGUNTAS_NECESIDAD, type Ciudad } from "./descubrir_contenido";
import { documento, html, type Seguro } from "./plantilla";

const NOMBRE_SERVICIO: Record<string, string> = { "app-android": "App Android", "desarrollo-medida": "Desarrollo a medida" };

const CABECERAS = { "X-Robots-Tag": "all", "Cache-Control": "public, max-age=3600" };

/** JSON-LD con «<» escapado, listo para la plantilla. */
const ld = (datos: unknown) => JSON.stringify(datos).replace(/</g, "\\u003c");

const faqLd = (preguntas: [string, string][]) => ({
  "@type": "FAQPage",
  mainEntity: preguntas.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

const migas = (origen: string, pasos: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [["Inicio", "/"] as [string, string], ...pasos].map(([name, ruta], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${origen}${ruta}`,
  })),
});

/** Pie común de las páginas públicas generadas: enlaces internos que ayudan a Google a descubrirlas. */
export function piePublico(): Seguro {
  return html`<footer class="pie"><div class="envoltura pie-fila">
  <span class="marca marca-pie"><img src="/img/emblema-256.png" alt="" width="28" height="28"><span>Crea<b>Thor</b></span></span>
  <p>Desarrollo de software · ${CIUDADES.map((c, i) => html`${i ? " · " : ""}<a href="/desarrollo-de-software/${c.id}">${c.nombre}</a>`)} · <a href="/que-necesito">¿Qué necesito?</a> · <a href="/privacidad">Privacidad</a></p>
</div></footer>`;
}

const tarjetas = NECESIDADES.map(
  (n) => html`<article class="necesidad">
    <p class="necesidad-frase">«${n.frase}»</p>
    <h3>${n.nombre}</h3>
    <p>${n.explicacion}</p>
    <a href="/servicios/${n.servicio}">${NOMBRE_SERVICIO[n.servicio]} →</a>
  </article>`,
);

const llamado = (titulo: string) => html`<section class="llamado srv-llamado"><div class="envoltura llamado-caja">
    <img src="/img/emblema-256.png" alt="" width="88" height="88">
    <div><h2>${titulo}</h2><p>Cuéntalo con tus palabras: la asesora te dice qué te sirve y cuánto cuesta, en minutos.</p></div>
    <div class="llamado-acciones"><a class="btn btn-oro" href="/#chat">Hablar con la asesora</a><a class="btn btn-contorno" href="/cotizar">Ver precios</a></div>
  </div></section>`;

const faq = (preguntas: [string, string][]) =>
  html`<div class="faq">${preguntas.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div>`;

export function verQueNecesito({ url }: Contexto): Response {
  const canonico = `${url.origin}/que-necesito`;
  const cuerpo = html`
${cabecera("servicio")}
<main>
  <section class="srv-heroe"><div class="envoltura">
    <p class="antetitulo">¿Qué necesito?</p>
    <h1>¿No sabes cómo se llama lo que necesitas? Aquí te ayudamos</h1>
    <p class="bajada">No tienes que saber de tecnología. Busca la frase que más se parece a lo que quieres
      y te decimos cómo se llama, para qué sirve y cuánto puede costar.</p>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">Lo que la gente nos pide</p>
    <h2>Dilo con tus palabras</h2>
    <div class="necesidades">${tarjetas}</div>
  </div></section>

  <section class="seccion seccion-suave"><div class="envoltura">
    <p class="antetitulo">También nos encuentran como</p>
    <h2>Otras formas de decirlo</h2>
    <p class="intro">Si llegaste buscando alguna de estas frases, estás en el lugar correcto:</p>
    <p class="srv-casos">${COMO_LO_BUSCAN.map((x) => html`<span>${x}</span>`)}</p>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">Preguntas frecuentes</p>
    <h2>Antes de decidir</h2>
    ${faq(PREGUNTAS_NECESIDAD)}
  </div></section>

  ${llamado("¿Sigues sin saber qué necesitas?")}
</main>
${piePublico()}`;

  const jsonLd = ld({
    "@context": "https://schema.org",
    "@graph": [
      faqLd(PREGUNTAS_NECESIDAD),
      migas(url.origin, [["¿Qué necesito?", "/que-necesito"]]),
      {
        "@type": "ItemList",
        name: "Soluciones de software que ofrece CreaThor",
        itemListElement: NECESIDADES.map((n, i) => ({ "@type": "ListItem", position: i + 1, name: n.nombre, url: `${url.origin}/servicios/${n.servicio}` })),
      },
    ],
  });

  return respuestaHtml(
    documento({
      titulo: "¿Qué tipo de software o app necesito? Guía sin tecnicismos · CreaThor",
      descripcion: "¿Quieres una app, un programa de inventario o un sistema para tu negocio y no sabes cómo se llama? Te explicamos cada opción con palabras sencillas y precios desde $4.000.000.",
      estilos: ["/sitio.css", "/servicio.css", "/descubrir.css"],
      imagen: `${url.origin}/img/compartir.jpg`,
      indexar: true,
      canonico,
      jsonLd,
      cuerpo,
    }),
    200,
    CABECERAS,
  );
}

function paginaCiudad(c: Ciudad, origen: string): string {
  const canonico = `${origen}/desarrollo-de-software/${c.id}`;
  const preguntas: [string, string][] = [
    [
      `¿Pueden reunirse conmigo ${c.en}?`,
      c.presencial
        ? `Sí. En ${c.nombre} podemos reunirnos en persona, o por videollamada, llamada o WhatsApp si lo prefieres.`
        : "En Mocoa y Villagarzón nos reunimos en persona. En el resto del departamento, por videollamada, llamada o WhatsApp.",
    ],
    [`¿Cuánto cuesta una aplicación o un programa ${c.en}?`, "Una app Android parte de $4.000.000 COP y un sistema a la medida de $5.000.000 COP. El valor final depende de lo que necesites y se explica punto por punto."],
    ["¿Cuánto se demora?", "Depende del alcance. Entregamos por etapas, así ves avances desde las primeras semanas."],
    ["¿El programa queda a mi nombre?", "Sí. Te entregamos el código fuente y la documentación del proyecto."],
  ];
  const otras = CIUDADES.filter((x) => x.id !== c.id);
  const cuerpo = html`
${cabecera("servicio")}
<main>
  <section class="srv-heroe"><div class="envoltura">
    <p class="antetitulo">Ingeniería de software ${c.en}</p>
    <h1>${c.h1}</h1>
    <p class="bajada">${c.parrafos[0]}</p>
    <div class="acciones">
      <a class="btn btn-oro" href="/#chat">Cotizar mi proyecto</a>
      <a class="btn btn-contorno" href="/agendar">Agendar una reunión</a>
    </div>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">Software hecho cerca de ti</p>
    <h2>Tecnología para negocios ${c.en}</h2>
    ${c.parrafos.slice(1).map((p) => html`<p class="intro">${p}</p>`)}
    <p class="srv-casos">Trabajamos con: ${c.negocios.map((x) => html`<span>${x}</span>`)}</p>
  </div></section>

  <section class="seccion seccion-suave"><div class="envoltura">
    <p class="antetitulo">Lo que podemos hacer por ti</p>
    <h2>¿Qué necesitas resolver?</h2>
    <div class="necesidades">${tarjetas.slice(0, 6)}</div>
    <p class="ver-portafolio"><a class="btn btn-contorno-oscuro" href="/que-necesito">Ver todas las opciones</a></p>
  </div></section>

  <section class="seccion"><div class="envoltura">
    <p class="antetitulo">Preguntas frecuentes</p>
    <h2>Lo que más nos preguntan ${c.en}</h2>
    ${faq(preguntas)}
    <p class="intro">También atendemos ${otras.map((o, i) => html`${i ? " y " : ""}<a href="/desarrollo-de-software/${o.id}">${o.en}</a>`)}, en toda Colombia y en el exterior.</p>
  </div></section>

  ${llamado(`¿Tienes un negocio ${c.en}?`)}
</main>
${piePublico()}`;

  const jsonLd = ld({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: `Desarrollo de software y apps ${c.en}`,
        serviceType: "Desarrollo de software a la medida",
        description: c.descripcion,
        url: canonico,
        provider: { "@type": "ProfessionalService", "@id": `${origen}/#empresa`, name: "CreaThor", url: `${origen}/`, telephone: "+57 318 475 0620" },
        areaServed: { "@type": c.id === "putumayo" ? "AdministrativeArea" : "City", name: c.id === "putumayo" ? "Putumayo, Colombia" : `${c.nombre}, Putumayo, Colombia` },
      },
      faqLd(preguntas),
      migas(origen, [[`Desarrollo de software ${c.en}`, `/desarrollo-de-software/${c.id}`]]),
    ],
  });

  return documento({
    titulo: c.titulo,
    descripcion: c.descripcion,
    estilos: ["/sitio.css", "/servicio.css", "/descubrir.css"],
    imagen: `${origen}/img/compartir.jpg`,
    indexar: true,
    canonico,
    jsonLd,
    cuerpo,
  });
}

export function verCiudad({ params, url }: Contexto): Response {
  const c = CIUDADES.find((x) => x.id === params.id);
  if (!c) return Response.redirect(`${url.origin}/desarrollo-de-software/putumayo`, 301);
  return respuestaHtml(paginaCiudad(c, url.origin), 200, CABECERAS);
}
