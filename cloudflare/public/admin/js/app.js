// Arranque del panel: sesión, estructura y rutas (#/clientes/<id>).
import { api } from "./api.js";
import { crearBandeja } from "./bandeja.js";
import { h, icono, montar } from "./dom.js";
import { pantallaEntrada } from "./login.js";

const app = document.getElementById("app");
let bandeja = null;

const idDeRuta = () => decodeURIComponent((/^#\/clientes\/(.+)$/.exec(location.hash) ?? [])[1] ?? "") || null;

function navegar(id) {
  const destino = id ? `#/clientes/${encodeURIComponent(id)}` : "#/clientes";
  if (location.hash !== destino) history.pushState(null, "", destino);
}

async function salir() {
  try { await api.salir(); } catch (_) { /* la cookie expira sola */ }
  mostrarEntrada(true);
}

function mostrarPanel() {
  bandeja?.destruir();
  const contenido = h("main", { class: "contenido" });
  montar(app, h("div", { class: "armazon" },
    h("nav", { class: "riel", "aria-label": "Secciones" },
      h("a", { class: "riel-marca", href: "/", title: "Ver el sitio" }, h("img", { src: "/img/emblema-256.png", alt: "CreaThor" })),
      h("a", { href: "#/clientes", "aria-current": "page" }, icono("clientes"), "Clientes"),
      h("button", { type: "button", class: "salir", onclick: salir }, icono("salir"), "Salir"),
    ),
    contenido,
  ));
  app.classList.remove("cargando-app");
  app.removeAttribute("aria-busy");
  bandeja = crearBandeja(contenido, { idInicial: idDeRuta(), alNavegar: navegar });
}

function mostrarEntrada(configurado) {
  bandeja?.destruir();
  bandeja = null;
  app.classList.remove("cargando-app");
  app.removeAttribute("aria-busy");
  pantallaEntrada(app, { configurado, alEntrar: mostrarPanel });
}

window.addEventListener("popstate", () => bandeja?.irA(idDeRuta()));
window.addEventListener("sesion-vencida", () => bandeja && mostrarEntrada(true));

(async () => {
  try {
    const e = await api.estado();
    e.autenticado ? mostrarPanel() : mostrarEntrada(true);
  } catch (err) {
    // 503 = panel sin ADMIN_CLAVE: se explica cómo activarlo.
    mostrarEntrada(err.estado !== 503);
  }
})();
