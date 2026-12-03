// Proyectos: avance por etapas, novedades que el cliente ve en su portal y estado del proyecto.
import { api } from "./api.js";
import { avisar, copiar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { haceCuanto } from "./formato.js";
import { montarPostventa } from "./proyecto_postventa.js";

const ESTADOS_HITO = [["pendiente", "Por empezar"], ["en_curso", "En curso"], ["listo", "Listo"]];
const ESTADOS = [["activo", "En marcha"], ["pausado", "En pausa"], ["terminado", "Terminado"]];

const avance = (hitos) => hitos.length ? Math.round((hitos.reduce((t, x) => t + (x.estado === "listo" ? 1 : x.estado === "en_curso" ? 0.5 : 0), 0) / hitos.length) * 100) : 0;

function segmentos(opciones, actual, alElegir, etiqueta) {
  return h("div", { class: "segmentos", role: "group", "aria-label": etiqueta }, opciones.map(([v, t]) =>
    h("button", { type: "button", "aria-pressed": String(v === actual), onclick: () => v !== actual && alElegir(v) }, t)));
}

export function crearProyectos(contenedor, idInicial) {
  let proyectos = [];
  let origen = location.origin;
  let elegido = idInicial;
  const lista = h("div", { class: "proyectos-lista" }, h("div", { class: "esqueleto", style: { height: "90px" } }));
  const detalle = h("div", { class: "proyecto-detalle" });

  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera" }, h("h1", {}, "Proyectos"), h("p", {}, "Nacen cuando el cliente acepta la propuesta. Lo que marques aquí lo ve el cliente en su portal.")),
    h("div", { class: "proyectos-rejilla" }, lista, detalle),
  ));

  function pintarLista() {
    if (!proyectos.length) {
      montar(lista, h("div", { class: "tarjeta" }, h("p", { class: "nada" }, "Aún no hay proyectos. Crea una propuesta desde la ficha de un cliente; cuando la acepte, aparece aquí.")));
      return;
    }
    montar(lista, proyectos.map((p) => {
      const pct = avance(p.hitos);
      return h("button", { type: "button", class: "proyecto-item", "aria-current": String(p.id === elegido), onclick: () => { location.hash = `#/proyectos/${encodeURIComponent(p.id)}`; } },
        h("strong", {}, p.nombre, p.soporte_abiertas ? h("span", { class: "insignia", title: "Solicitudes de soporte sin resolver" }, `${p.soporte_abiertas} soporte`) : null),
        h("small", {}, `${p.cliente || "Cliente"} · ${ESTADOS.find(([e]) => e === p.estado)[1]} · ${pct} %`),
        h("span", { class: "barrita" }, h("span", { style: { width: `${pct}%` } })),
      );
    }));
  }

  async function cambiar(cambios, mensaje) {
    try {
      const { proyecto } = await api.cambiarProyecto(elegido, cambios);
      proyectos = proyectos.map((p) => (p.id === proyecto.id ? { ...p, ...proyecto } : p));
      pintarLista();
      pintarDetalle();
      if (mensaje) avisar(mensaje);
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  function pintarDetalle() {
    const p = proyectos.find((x) => x.id === elegido);
    if (!p) { montar(detalle); return; }
    const portal = `${origen}/proyecto/${p.enlace}`;
    const texto = h("textarea", { maxlength: "1500", placeholder: "Ej.: Terminamos las pantallas de pedidos; esta semana empezamos los pagos.", "aria-label": "Nueva novedad" });
    const publicar = h("button", { type: "submit", class: "btn btn-oro" }, "Publicar");
    const postventa = h("div", { class: "postventa" });
    montar(detalle,
      h("section", { class: "tarjeta" },
        h("div", { class: "proyecto-cabecera" },
          h("div", {}, h("h2", {}, p.nombre), h("small", { class: "nada" }, `${p.cliente || ""} · ${avance(p.hitos)} % · actualizado ${haceCuanto(p.actualizado_en)}`)),
          h("div", { class: "propuesta-acciones" },
            h("a", { class: "btn btn-suave", href: portal, target: "_blank", rel: "noopener" }, icono("ojo"), "Ver portal"),
            h("button", { type: "button", class: "btn btn-suave", onclick: () => copiar(portal, "Enlace del portal copiado ✓") }, icono("copiar"), "Copiar enlace"),
            h("a", { class: "btn btn-suave", href: `#/clientes/${encodeURIComponent(p.lead_id)}` }, icono("clientes"), "Cliente"),
          ),
        ),
        h("div", { class: "fila-estado" }, segmentos(ESTADOS, p.estado, (e) => cambiar({ estado: e }, "Estado actualizado"), "Estado del proyecto")),
      ),
      h("section", { class: "tarjeta" },
        h("h2", {}, "Etapas"),
        h("ol", { class: "hitos-proyecto" }, p.hitos.map((x, i) =>
          h("li", {}, h("span", {}, x.nombre), segmentos(ESTADOS_HITO, x.estado, (e) => cambiar({ hito: i, estado_hito: e }, e === "listo" ? `«${x.nombre}» lista ✓` : null), `Estado de ${x.nombre}`)))),
      ),
      h("section", { class: "tarjeta" },
        h("h2", {}, "Novedades para el cliente"),
        h("form", { class: "novedad-form", onsubmit: async (e) => {
          e.preventDefault();
          if (!texto.value.trim()) return texto.focus();
          publicar.disabled = true;
          await cambiar({ novedad: texto.value }, "Publicado en el portal ✓");
          publicar.disabled = false;
        } }, texto, h("div", {}, h("span", {}, "Aparece de inmediato en su portal."), publicar)),
        h("ul", { class: "novedades-admin" }, p.novedades.map((n) => h("li", {}, h("time", { datetime: n.en }, haceCuanto(n.en)), n.texto))),
      ),
      postventa,
    );
    montarPostventa(postventa, p.id, (abiertas) => {
      proyectos = proyectos.map((x) => (x.id === p.id ? { ...x, soporte_abiertas: abiertas } : x));
      pintarLista();
    });
  }

  async function cargar() {
    try {
      const r = await api.proyectos();
      proyectos = r.proyectos;
      origen = r.origen;
      elegido ??= proyectos[0]?.id ?? null;
      pintarLista();
      pintarDetalle();
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  cargar();
  return {
    irA(id) { elegido = id ?? proyectos[0]?.id ?? null; pintarLista(); pintarDetalle(); },
    destruir() {},
  };
}
