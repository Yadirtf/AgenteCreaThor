// Gráficas sencillas en HTML (una sola serie, un solo tono): barras por día y barras horizontales.
import { h } from "./dom.js";

const formatoDia = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

/** Barras verticales por día, con un globo al pasar el cursor o tocar. */
export function barrasDiarias(serie, campo) {
  const maximo = Math.max(1, ...serie.map((d) => d[campo]));
  const total = serie.reduce((t, d) => t + d[campo], 0);
  const globo = h("div", { class: "globo-grafica", hidden: true });
  const cada = Math.ceil(serie.length / 8); // etiquetas del eje: como mucho 8
  const barras = serie.map((d, i) => {
    const etiqueta = formatoDia.format(new Date(`${d.dia}T00:00:00Z`)).replace(".", "");
    const barra = h("div", { class: "barra-dia", tabindex: "0", "aria-label": `${etiqueta}: ${d[campo]}` },
      h("span", { class: "barra-relleno", style: { height: `${(d[campo] / maximo) * 100}%` } }),
      i % cada === 0 ? h("small", {}, etiqueta) : null,
    );
    const mostrar = () => {
      globo.textContent = `${etiqueta} · ${d[campo]}`;
      globo.hidden = false;
      globo.style.setProperty("left", `${((i + 0.5) / serie.length) * 100}%`);
    };
    barra.addEventListener("pointerenter", mostrar);
    barra.addEventListener("focus", mostrar);
    barra.addEventListener("pointerleave", () => { globo.hidden = true; });
    barra.addEventListener("blur", () => { globo.hidden = true; });
    return barra;
  });
  if (!total) return h("p", { class: "nada" }, "Todavía no hay conversaciones en este periodo.");
  return h("div", { class: "grafica-dias" },
    h("div", { class: "grafica-tope" }, h("span", {}, `Máximo: ${maximo}`)),
    h("div", { class: "barras-dias", role: "img", "aria-label": `${total} en el periodo` }, barras, globo),
  );
}

/** Lista de barras horizontales con su valor escrito (no depende del color). */
export function barrasHorizontales(filas, vacio) {
  if (!filas.length) return h("p", { class: "nada" }, vacio);
  const maximo = Math.max(1, ...filas.map((f) => f.valor));
  return h("ul", { class: "barras-h" }, filas.map((f) =>
    h("li", {},
      h("span", { class: "barras-h-etiqueta" }, f.etiqueta),
      h("span", { class: "barras-h-pista" }, h("span", { style: { width: `${Math.max(2, (f.valor / maximo) * 100)}%`, ...(f.color ? { "--c": f.color } : {}) } })),
      h("span", { class: "barras-h-valor" }, f.valor.toLocaleString("es-CO"), f.nota ? h("small", {}, ` · ${f.nota}`) : null),
    )));
}
