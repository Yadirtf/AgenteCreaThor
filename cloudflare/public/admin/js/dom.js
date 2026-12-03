// Construcción del DOM sin innerHTML: todo texto entra como textContent (sin riesgo de XSS).

/** h("a", { href, class: "btn", onclick }, "texto", otroNodo) */
export function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  agregar(el, hijos);
  return el;
}

function agregar(el, hijos) {
  for (const hijo of hijos.flat(Infinity)) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
}

// Íconos de trazo (24×24). Se dibujan con createElementNS para no usar innerHTML.
const TRAZOS = {
  clientes: ["M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1", "M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6", "M21 19v-1a4 4 0 0 0-3-3.9", "M16 4.1a3 3 0 0 1 0 5.8"],
  salir: ["M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 16l-4-4 4-4", "M6 12h10"],
  buscar: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14", "m20 20-4-4"],
  ojo: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6"],
  volver: ["M15 18l-6-6 6-6"],
  whatsapp: ["M4 20l1.3-4.2A8 8 0 1 1 8.4 19z", "M9 9.5c.3 2 2.3 4.2 5 5l1.3-1.2-1.8-1-.8.7c-.9-.4-1.8-1.3-2.2-2.2l.7-.8-1-1.8z"],
  copiar: ["M9 9h10v10H9z", "M5 15V5h10"],
  abrir: ["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
  pdf: ["M6 3h8l4 4v14H6z", "M14 3v4h4", "M9 13h6M9 17h4"],
  calendario: ["M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1", "M4 10h16", "M9 3v4M15 3v4"],
  inicio: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
  catalogo: ["M4 5h7v7H4z", "M13 5h7v7h-7z", "M4 14h7v6H4z", "M13 14h7v6h-7z"],
  estrella: ["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"],
  subir: ["M12 19V5", "M6 11l6-6 6 6"],
  bajar: ["M12 5v14", "M6 13l6 6 6-6"],
  mas: ["M12 5v14", "M5 12h14"],
  proyectos: ["M4 7h16v12H4z", "M9 7V5h6v2", "M4 12h16"],
  enviar: ["M4 12l16-8-6 16-2.5-6.5z", "M11.5 13.5 20 4"],
  descargar: ["M12 4v11", "M7 10l5 5 5-5", "M5 20h14"],
  pulso: ["M3 12h4l3-7 4 14 3-7h4"],
  basura: ["M4 7h16", "M10 11v6M14 11v6", "M6 7l1 13h10l1-13", "M9 7V4h6v3"],
};

export function icono(nombre, clase = "i") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", clase);
  svg.setAttribute("aria-hidden", "true");
  for (const d of TRAZOS[nombre] ?? []) {
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

/** Reemplaza el contenido de un contenedor. */
export function montar(contenedor, ...hijos) {
  contenedor.replaceChildren();
  agregar(contenedor, hijos);
}
