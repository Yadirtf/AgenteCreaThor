// Plantillas HTML seguras: todo lo interpolado se escapa, salvo otro fragmento `html`.

export class Seguro {
  constructor(readonly valor: string) {}
  toString(): string {
    return this.valor;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ESCAPES[c]!);
}

function aHtml(v: unknown): string {
  if (v instanceof Seguro) return v.valor;
  if (Array.isArray(v)) return v.map(aHtml).join("");
  if (v === null || v === undefined || v === false) return "";
  return escapar(String(v));
}

/** html`<p>${texto}</p>` → fragmento con `texto` escapado. */
export function html(partes: TemplateStringsArray, ...valores: unknown[]): Seguro {
  return new Seguro(partes.reduce((acc, parte, i) => acc + parte + (i < valores.length ? aHtml(valores[i]) : ""), ""));
}

interface Documento {
  titulo: string;
  descripcion: string;
  estilos: string[];
  scripts?: string[];
  /** Vista previa al compartir el enlace (WhatsApp, Telegram…). */
  imagen?: string;
  /** Por defecto las páginas generadas no se indexan (cotizaciones privadas). */
  indexar?: boolean;
  canonico?: string;
  /** Idioma de la página (por defecto español). */
  idioma?: "es" | "en";
  /** Versiones en otros idiomas: hreflang → URL absoluta (incluye la propia y x-default). */
  alternos?: Record<string, string>;
  /** JSON-LD ya serializado y con «<» escapado. */
  jsonLd?: string;
  cuerpo: Seguro;
}

export function documento(d: Documento): string {
  return html`<!doctype html>
<html lang="${d.idioma ?? "es"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${d.titulo}</title>
<meta name="description" content="${d.descripcion}">
<meta name="robots" content="${d.indexar ? "index, follow" : "noindex, nofollow"}">
${d.canonico ? html`<link rel="canonical" href="${d.canonico}">` : ""}
${Object.entries(d.alternos ?? {}).map(([lang, href]) => html`<link rel="alternate" hreflang="${lang}" href="${href}">`)}
<meta name="theme-color" content="#0a1633">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CreaThor">
<meta property="og:title" content="${d.titulo}">
<meta property="og:description" content="${d.descripcion}">
<meta property="og:locale" content="${d.idioma === "en" ? "en_US" : "es_CO"}">
${d.canonico ? html`<meta property="og:url" content="${d.canonico}">` : ""}
${d.imagen ? html`<meta property="og:image" content="${d.imagen}"><meta name="twitter:card" content="summary_large_image">` : ""}
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
${d.estilos.map((e) => html`<link rel="stylesheet" href="${e}">`)}
${d.jsonLd ? html`<script type="application/ld+json">${new Seguro(d.jsonLd)}</script>` : ""}
</head>
<body>
${d.cuerpo}
${(d.scripts ?? []).map((s) => html`<script src="${s}" defer></script>`)}
</body>
</html>`.valor;
}
