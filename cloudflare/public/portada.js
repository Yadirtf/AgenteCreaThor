// Portada: muestra la sección de portafolio solo si hay casos publicados desde el panel.
(async () => {
  const seccion = document.getElementById("portafolio");
  const lista = document.getElementById("casos");
  if (!seccion || !lista) return;
  let casos = [];
  try {
    const r = await fetch("/api/portafolio");
    if (r.ok) ({ casos } = await r.json());
  } catch (_) { return; }
  if (!casos.length) return;
  // Los estilos del portafolio se cargan solo cuando hacen falta.
  document.querySelector("link[data-tarde]")?.setAttribute("media", "all");
  const el = (tag, clase, texto) => Object.assign(document.createElement(tag), { className: clase, textContent: texto });
  for (const c of casos.slice(0, 3)) {
    const a = el("article", "caso", "");
    if (c.sector) a.append(el("p", "caso-sector", c.sector));
    a.append(el("h3", "", c.titulo));
    if (c.problema) a.append(el("p", "", c.problema));
    if (c.resultado) a.append(el("p", "caso-resultado", c.resultado));
    lista.append(a);
  }
  seccion.hidden = false;
})();
