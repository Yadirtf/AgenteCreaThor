// Cabecera única del sitio público: mismos enlaces en todas las páginas que ve el cliente.
// Las páginas del Worker la insertan al generar el HTML; las estáticas la llevan estampada
// entre marcas (npm run cabecera) y una prueba verifica que no se desincronicen.
import { html, type Seguro } from "./plantilla";

export type Idioma = "es" | "en";

/** Clave de la página actual: marca su enlace con aria-current. */
export type Pagina = "inicio" | "servicio" | "portafolio" | "preguntas" | "cotizar" | "agendar" | "privacidad";

interface Enlace {
  href: string;
  texto: string;
  pagina?: Pagina;
}

interface Textos {
  inicio: string;
  marca: string;
  menu: string;
  abrir: string;
  cta: string;
  chat: string;
  enlaces: Enlace[];
  otroIdioma: { href: string; texto: string; lang: Idioma };
}

const TEXTOS: Record<Idioma, Textos> = {
  es: {
    inicio: "/",
    marca: "CreaThor, inicio",
    menu: "Principal",
    abrir: "Menú",
    cta: "Cotizar ahora",
    chat: "/#chat",
    enlaces: [
      { href: "/#servicios", texto: "Servicios", pagina: "servicio" },
      { href: "/portafolio", texto: "Portafolio", pagina: "portafolio" },
      { href: "/#proceso", texto: "Cómo trabajamos" },
      { href: "/preguntas.html", texto: "Preguntas", pagina: "preguntas" },
      { href: "/cotizar.html", texto: "Cotizador", pagina: "cotizar" },
      { href: "/agendar.html", texto: "Agendar", pagina: "agendar" },
    ],
    otroIdioma: { href: "/en/", texto: "English", lang: "en" },
  },
  en: {
    inicio: "/en/",
    marca: "CreaThor, home",
    menu: "Main",
    abrir: "Menu",
    cta: "Get a quote",
    chat: "/en/#chat",
    enlaces: [
      { href: "/en/#servicios", texto: "Services" },
      { href: "/en/#proceso", texto: "How we work" },
      { href: "/en/#confianza", texto: "Guarantees" },
    ],
    otroIdioma: { href: "/", texto: "Español", lang: "es" },
  },
};

export function cabecera(pagina: Pagina, idioma: Idioma = "es"): Seguro {
  const t = TEXTOS[idioma];
  const enlace = (e: Enlace) =>
    e.pagina === pagina ? html`<a href="${e.href}" aria-current="page">${e.texto}</a>` : html`<a href="${e.href}">${e.texto}</a>`;
  return html`<header class="cabecera" id="cabecera">
    <div class="envoltura cabecera-fila">
      <a class="marca" href="${t.inicio}" aria-label="${t.marca}"><img src="/img/emblema-256.png" alt="" width="40" height="40"><span>Crea<b>Thor</b></span></a>
      <button class="menu-boton" type="button" aria-controls="menu-principal" aria-expanded="false" hidden><span class="menu-icono" aria-hidden="true"></span><span class="menu-boton-texto">${t.abrir}</span></button>
      <nav class="menu" id="menu-principal" aria-label="${t.menu}">
        ${t.enlaces.map(enlace)}
        <a href="${t.otroIdioma.href}" hreflang="${t.otroIdioma.lang}" lang="${t.otroIdioma.lang}" class="idioma">${t.otroIdioma.texto}</a>
      </nav>
      <a class="btn btn-oro btn-chico cabecera-cta" href="${t.chat}" data-abrir-chat>${t.cta}</a>
    </div>
  </header>
  <script src="/cabecera.js" defer></script>`;
}

// ---- Páginas estáticas: la cabecera va estampada entre estas marcas ----

export const MARCA_INICIO = "<!-- cabecera: generada por src/publico/navegacion.ts (npm run cabecera) -->";
export const MARCA_FIN = "<!-- /cabecera -->";

export const PAGINAS_ESTATICAS: { archivo: string; pagina: Pagina; idioma: Idioma }[] = [
  { archivo: "index.html", pagina: "inicio", idioma: "es" },
  { archivo: "en/index.html", pagina: "inicio", idioma: "en" },
  { archivo: "cotizar.html", pagina: "cotizar", idioma: "es" },
  { archivo: "agendar.html", pagina: "agendar", idioma: "es" },
  { archivo: "preguntas.html", pagina: "preguntas", idioma: "es" },
  { archivo: "privacidad.html", pagina: "privacidad", idioma: "es" },
];

/** Reemplaza lo que haya entre las marcas (o el <header class="cabecera"> la primera vez). */
export function estampar(documento: string, pagina: Pagina, idioma: Idioma): string {
  const bloque = `${MARCA_INICIO}\n  ${cabecera(pagina, idioma).valor}\n  ${MARCA_FIN}`;
  const i = documento.indexOf(MARCA_INICIO);
  if (i >= 0) {
    const f = documento.indexOf(MARCA_FIN, i);
    if (f < 0) throw new Error("Falta la marca de cierre de la cabecera");
    return documento.slice(0, i) + bloque + documento.slice(f + MARCA_FIN.length);
  }
  const inicio = documento.search(/<header class="cabecera"/);
  if (inicio < 0) throw new Error("No hay cabecera que reemplazar");
  const fin = documento.indexOf("</header>", inicio) + "</header>".length;
  return documento.slice(0, inicio) + bloque + documento.slice(fin);
}
