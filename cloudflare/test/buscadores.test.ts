// Posicionamiento en buscadores: sitemap, canonical, hreflang y páginas para búsquedas locales.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Env } from "../src/entorno";
import type { Contexto } from "../src/http/rutas";
import { CIUDADES, NECESIDADES } from "../src/publico/descubrir_contenido";
import { verCiudad, verQueNecesito } from "../src/publico/descubrir";
import { verServicio, verServicioEn } from "../src/publico/servicio";
import { crearD1 } from "./d1";

const SITIO = "https://mi.creathor.workers.dev";
const publico = (ruta: string) => readFileSync(new URL(`../public/${ruta}`, import.meta.url), "utf8");

function contexto(ruta: string, params: Record<string, string> = {}): Contexto {
  const url = new URL(ruta, SITIO);
  return { req: new Request(url), env: { DB: crearD1() } as unknown as Env, ctx: {} as ExecutionContext, url, params };
}

/** Rutas que responde el Worker (las demás deben ser archivos de public/). */
const DINAMICAS = [/^\/servicios\/[a-z-]+$/, /^\/en\/services\/[a-z-]+$/, /^\/que-necesito$/, /^\/desarrollo-de-software\/[a-z-]+$/];

function existeEstatico(ruta: string): boolean {
  if (ruta === "/") return existsSync(new URL("../public/index.html", import.meta.url));
  if (ruta.endsWith("/")) return existsSync(new URL(`../public${ruta}index.html`, import.meta.url));
  return existsSync(new URL(`../public${ruta}.html`, import.meta.url));
}

const jsonLd = (pagina: string) =>
  [...pagina.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as Record<string, unknown>);

describe("sitemap y canonical", () => {
  const sitemap = publico("sitemap.xml");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);

  it("usa direcciones limpias, sin .html (Cloudflare las redirige y Google no indexa redirecciones)", () => {
    expect(urls.length).toBeGreaterThan(10);
    for (const u of urls) expect(u).not.toMatch(/\.html$/);
  });

  it("cada dirección del sitemap existe como archivo o como ruta del Worker", () => {
    for (const u of urls) {
      const ruta = u.replace(SITIO, "");
      expect(existeEstatico(ruta) || DINAMICAS.some((r) => r.test(ruta)), ruta).toBe(true);
    }
  });

  it("incluye cada ciudad y cada servicio en los dos idiomas", () => {
    for (const c of CIUDADES) expect(urls).toContain(`${SITIO}/desarrollo-de-software/${c.id}`);
    for (const id of ["app-android", "desarrollo-medida"]) {
      expect(urls).toContain(`${SITIO}/servicios/${id}`);
      expect(urls).toContain(`${SITIO}/en/services/${id}`);
    }
  });

  it("las páginas estáticas apuntan su canonical a la dirección del sitemap", () => {
    for (const archivo of ["index.html", "en/index.html", "cotizar.html", "agendar.html", "preguntas.html", "privacidad.html"]) {
      const canonico = /<link rel="canonical" href="([^"]+)">/.exec(publico(archivo))?.[1];
      expect(urls, archivo).toContain(canonico);
    }
  });

  it("no quedan enlaces internos a .html en las páginas públicas", () => {
    for (const archivo of ["index.html", "en/index.html", "cotizar.html", "agendar.html", "preguntas.html", "privacidad.html"]) {
      expect(publico(archivo), archivo).not.toMatch(/href="\/[a-z-]+\.html/);
    }
  });

  it("robots.txt anuncia el sitemap y no bloquea las páginas nuevas", () => {
    const robots = publico("robots.txt");
    expect(robots).toContain(`Sitemap: ${SITIO}/sitemap.xml`);
    for (const r of ["/que-necesito", "/desarrollo-de-software", "/servicios", "/en/services"]) expect(robots).not.toContain(`Disallow: ${r}`);
  });
});

describe("portada", () => {
  const portada = publico("index.html");

  it("título y H1 dicen lo que la gente busca", () => {
    expect(portada).toMatch(/<title>[^<]*Desarrollo de software[^<]*apps[^<]*<\/title>/i);
    expect(portada).toMatch(/<h1>[^<]*[Aa]pps y software/);
  });

  it("nombra las ciudades y enlaza sus páginas", () => {
    for (const c of CIUDADES) expect(portada).toContain(`href="/desarrollo-de-software/${c.id}"`);
    expect(portada).toContain('href="/que-necesito"');
  });

  it("declara el nombre del sitio para que Google no muestre «Cloudflare»", () => {
    const [sitio] = jsonLd(portada);
    expect(sitio).toMatchObject({ "@type": "WebSite", name: "CreaThor", url: `${SITIO}/` });
  });

  it("los datos estructurados son JSON válido con la ciudad", () => {
    const [, empresa] = jsonLd(portada);
    expect(empresa!["@type"]).toBe("ProfessionalService");
    expect(JSON.stringify(empresa)).toContain("Villagarzón");
    expect(JSON.stringify(empresa)).toContain("Mocoa");
  });

  it("las preguntas frecuentes visibles coinciden con su JSON-LD", () => {
    const preguntas = publico("preguntas.html");
    const [faq] = jsonLd(preguntas) as { mainEntity: unknown[] }[];
    expect(faq!.mainEntity.length).toBe((preguntas.match(/<details>/g) ?? []).length);
  });
});

describe("páginas para buscadores", () => {
  it("/que-necesito explica cada necesidad con palabras sencillas", async () => {
    const r = verQueNecesito(contexto("/que-necesito"));
    const pagina = await r.text();
    expect(r.status).toBe(200);
    expect(pagina).toContain('<meta name="robots" content="index, follow">');
    expect(pagina).toContain(`<link rel="canonical" href="${SITIO}/que-necesito">`);
    for (const n of NECESIDADES) expect(pagina).toContain(n.nombre);
    expect(jsonLd(pagina)).toHaveLength(1);
  });

  it.each(CIUDADES.map((c) => [c.id, c] as const))("/desarrollo-de-software/%s es indexable y propia", async (id, c) => {
    const r = verCiudad(contexto(`/desarrollo-de-software/${id}`, { id }));
    const pagina = await r.text();
    expect(r.status).toBe(200);
    expect(pagina).toContain(`<title>${c.titulo.replace("&", "&amp;")}</title>`);
    expect(pagina).toContain(`<link rel="canonical" href="${SITIO}/desarrollo-de-software/${id}">`);
    expect(pagina).toContain(c.parrafos[1]);
    expect(jsonLd(pagina)).toHaveLength(1);
  });

  it("una ciudad desconocida redirige a la página del Putumayo", () => {
    const r = verCiudad(contexto("/desarrollo-de-software/bogota", { id: "bogota" }));
    expect(r.status).toBe(301);
    expect(r.headers.get("Location")).toBe(`${SITIO}/desarrollo-de-software/putumayo`);
  });

  it("cada ciudad tiene un texto distinto (Google castiga el contenido duplicado)", () => {
    const textos = CIUDADES.map((c) => c.parrafos.join(" "));
    expect(new Set(textos).size).toBe(CIUDADES.length);
  });
});

describe("servicios en dos idiomas", () => {
  it("la página en español enlaza su versión en inglés con hreflang", async () => {
    const pagina = await (await verServicio(contexto("/servicios/app-android", { id: "app-android" }))).text();
    expect(pagina).toContain('<html lang="es">');
    expect(pagina).toContain("<h1>Desarrollo de apps Android</h1>");
    expect(pagina).toContain(`<link rel="alternate" hreflang="en" href="${SITIO}/en/services/app-android">`);
    expect(pagina).toContain('href="/cotizar?servicio=app-android"');
  });

  it("la página en inglés está en inglés y apunta a la española", async () => {
    const r = await verServicioEn(contexto("/en/services/desarrollo-medida", { id: "desarrollo-medida" }));
    const pagina = await r.text();
    expect(r.status).toBe(200);
    expect(pagina).toContain('<html lang="en">');
    expect(pagina).toContain("Custom software development in Colombia");
    expect(pagina).toContain("COP 5,000,000");
    expect(pagina).toContain(`<link rel="canonical" href="${SITIO}/en/services/desarrollo-medida">`);
    expect(pagina).toContain(`<link rel="alternate" hreflang="es" href="${SITIO}/servicios/desarrollo-medida">`);
    expect(pagina).toContain('<meta property="og:locale" content="en_US">');
  });
});

describe("efectos de scroll de la portada", () => {
  it("se cargan en las dos portadas y el manifiesto está escrito en el HTML (los buscadores lo leen)", () => {
    for (const archivo of ["index.html", "en/index.html"]) {
      const pagina = publico(archivo);
      expect(pagina, archivo).toContain('<script src="/efectos.js" defer></script>');
      expect(pagina, archivo).toContain('<link rel="stylesheet" href="/efectos.css">');
      expect(pagina, archivo).toMatch(/<p class="manifiesto-texto">[^<]+<em>/);
    }
  });

  it("solo ocultan o mueven algo bajo .fx, que efectos.js no pone con «reducir movimiento»", () => {
    const css = publico("efectos.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    for (const [, selector, cuerpo] of reglas) {
      if (/opacity:\s*0[;\s]|translate|rotate|scale\(/.test(cuerpo!) && !selector!.includes("manifiesto-sello") && !selector!.includes("barra-lectura")) {
        expect(selector!.trim(), selector).toMatch(/^\.fx /);
      }
    }
    expect(publico("efectos.js")).toContain("prefers-reduced-motion: reduce");
  });
});
