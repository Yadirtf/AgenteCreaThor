// Portada: el portafolio y las reseñas aparecen solo cuando hay algo publicado desde el panel.
const el = (tag, clase, texto) => Object.assign(document.createElement(tag), { className: clase, textContent: texto });

async function leer(ruta, clave) {
  try {
    const r = await fetch(ruta);
    return r.ok ? ((await r.json())[clave] ?? []) : [];
  } catch (_) {
    return [];
  }
}

// Los estilos de estas secciones se cargan solo cuando hacen falta.
const estilos = () => document.querySelector("link[data-tarde]")?.setAttribute("media", "all");

async function portafolio() {
  const seccion = document.getElementById("portafolio");
  const lista = document.getElementById("casos");
  if (!seccion || !lista) return;
  const casos = await leer("/api/portafolio", "casos");
  if (!casos.length) return;
  estilos();
  for (const c of casos.slice(0, 3)) {
    const a = el("article", "caso", "");
    if (c.sector) a.append(el("p", "caso-sector", c.sector));
    a.append(el("h3", "", c.titulo));
    if (c.problema) a.append(el("p", "", c.problema));
    if (c.resultado) a.append(el("p", "caso-resultado", c.resultado));
    lista.append(a);
  }
  seccion.hidden = false;
}

async function resenas() {
  const seccion = document.getElementById("resenas");
  const lista = document.getElementById("lista-resenas");
  if (!seccion || !lista) return;
  const todas = await leer("/api/resenas", "resenas");
  if (!todas.length) return;
  estilos();
  for (const r of todas) {
    const f = el("figure", "resena", "");
    const estrellas = el("p", "resena-estrellas", "★".repeat(r.estrellas));
    estrellas.setAttribute("role", "img");
    estrellas.setAttribute("aria-label", `${r.estrellas} de 5 estrellas`);
    const autor = el("figcaption", "", r.autor);
    if (r.negocio) autor.append(el("span", "", r.negocio));
    f.append(estrellas, el("blockquote", "", `«${r.texto}»`), autor);
    lista.append(f);
  }
  seccion.hidden = false;
}

portafolio();
resenas();
