// Arranque del panel: sesión, riel de secciones y rutas (#/inicio, #/clientes/<id>, …).
import { api } from "./api.js";
import { crearAgenda } from "./agenda.js";
import { crearBandeja } from "./bandeja.js";
import { crearCatalogo } from "./catalogo.js";
import { h, icono, montar } from "./dom.js";
import { crearInicio } from "./inicio.js";
import { pantallaEntrada } from "./login.js";
import { crearPortafolio } from "./portafolio.js";
import { crearProyectos } from "./proyectos.js";
import { crearSistema } from "./sistema.js";

const app = document.getElementById("app");

/** Cada sección: ícono, nombre y cómo se dibuja. El orden es el del riel (las «ocultas» no salen en él). */
const SECCIONES = {
  inicio: { icono: "inicio", nombre: "Inicio", crear: (c) => crearInicio(c) },
  clientes: { icono: "clientes", nombre: "Clientes", crear: (c, id) => crearBandeja(c, { idInicial: id, alNavegar: (x) => navegar("clientes", x) }) },
  proyectos: { icono: "proyectos", nombre: "Proyectos", crear: (c, id) => crearProyectos(c, id) },
  agenda: { icono: "calendario", nombre: "Agenda", crear: (c) => crearAgenda(c) },
  catalogo: { icono: "catalogo", nombre: "Catálogo", crear: (c, sub) => crearCatalogo(c, sub) },
  portafolio: { icono: "estrella", nombre: "Portafolio", crear: (c) => crearPortafolio(c) },
  sistema: { icono: "pulso", nombre: "Sistema", oculta: true, crear: (c) => crearSistema(c) },
};

let actual = { seccion: null, vista: null };
let contenido = null;
let enlaces = {};

function leerRuta() {
  const [, seccion = "inicio", id = ""] = /^#\/([a-z]+)(?:\/(.+))?$/.exec(location.hash) ?? [];
  return { seccion: SECCIONES[seccion] ? seccion : "inicio", id: decodeURIComponent(id) || null };
}

function navegar(seccion, id = null) {
  const destino = `#/${seccion}${id ? `/${encodeURIComponent(id)}` : ""}`;
  if (location.hash !== destino) history.pushState(null, "", destino);
}

function mostrarRuta() {
  const { seccion, id } = leerRuta();
  for (const [s, a] of Object.entries(enlaces)) a.setAttribute("aria-current", s === seccion ? "page" : "false");
  // Dentro de Clientes solo cambia la ficha: no se vuelve a dibujar la lista.
  if (seccion === actual.seccion && actual.vista?.irA) return actual.vista.irA(id);
  actual.vista?.destruir?.();
  actual = { seccion, vista: SECCIONES[seccion].crear(contenido, id) };
  document.title = `${SECCIONES[seccion].nombre} · Panel CreaThor`;
}

async function salir() {
  try { await api.salir(); } catch (_) { /* la cookie expira sola */ }
  mostrarEntrada(true);
}

function listo() {
  app.classList.remove("cargando-app");
  app.removeAttribute("aria-busy");
}

function mostrarPanel() {
  contenido = h("main", { class: "contenido" });
  enlaces = Object.fromEntries(Object.entries(SECCIONES).filter(([, s]) => !s.oculta).map(([clave, s]) => [clave, h("a", { href: `#/${clave}` }, icono(s.icono), s.nombre)]));
  montar(app, h("div", { class: "armazon" },
    h("nav", { class: "riel", "aria-label": "Secciones" },
      h("a", { class: "riel-marca", href: "/", title: "Ver el sitio" }, h("img", { src: "/img/emblema-256.png", alt: "CreaThor" })),
      Object.values(enlaces),
      h("button", { type: "button", class: "salir", onclick: salir }, icono("salir"), "Salir"),
    ),
    contenido,
  ));
  listo();
  actual = { seccion: null, vista: null };
  mostrarRuta();
}

function mostrarEntrada(configurado) {
  actual.vista?.destruir?.();
  actual = { seccion: null, vista: null };
  contenido = null;
  listo();
  pantallaEntrada(app, { configurado, alEntrar: mostrarPanel });
}

window.addEventListener("popstate", () => contenido && mostrarRuta());
window.addEventListener("hashchange", () => contenido && mostrarRuta());
window.addEventListener("sesion-vencida", () => contenido && mostrarEntrada(true));

(async () => {
  try {
    const e = await api.estado();
    e.autenticado ? mostrarPanel() : mostrarEntrada(true);
  } catch (err) {
    // 503 = panel sin ADMIN_CLAVE: se explica cómo activarlo.
    mostrarEntrada(err.estado !== 503);
  }
})();
