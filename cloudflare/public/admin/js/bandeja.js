// Bandeja de clientes: embudo, búsqueda, lista y ficha. Navegable con el teclado.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { ETAPAS, colorEtapa, haceCuanto, iniciales, nombreEtapa, pesosCorto } from "./formato.js";
import { crearFicha } from "./ficha.js";

const ESPERA_BUSQUEDA_MS = 250;

export function crearBandeja(contenedor, { idInicial, alNavegar }) {
  const estado = { etapa: "", q: "", pagina: 0, leads: [], total: 0, conteos: {}, seleccionado: idInicial || null };
  let pedido = 0;

  const buscador = h("input", { type: "search", placeholder: "Buscar por nombre, negocio o teléfono", "aria-label": "Buscar clientes", oninput: alBuscar });
  const total = h("span");
  const exportar = h("a", { class: "btn btn-suave btn-icono btn-exportar", href: api.enlaceExportar({}), download: "", title: "Exportar a Excel (CSV) con los filtros actuales", "aria-label": "Exportar clientes a CSV" }, icono("descargar"));
  const embudo = h("div", { class: "embudo", role: "toolbar", "aria-label": "Filtrar por etapa" });
  const filas = h("div", { class: "filas", role: "list" });
  const panel = h("section", { class: "panel-ficha", "aria-label": "Ficha del cliente" });
  const raiz = h("div", { class: "bandeja" },
    h("section", { class: "lista", "aria-label": "Clientes" },
      h("header", { class: "lista-cabecera" },
        h("div", { class: "lista-titulo" }, h("h1", {}, "Clientes"), total, exportar),
        h("div", { class: "buscador" }, icono("buscar"), buscador, h("kbd", {}, "/")),
      ),
      embudo,
      filas,
    ),
    panel,
  );
  montar(contenedor, raiz);

  let temporizador;
  function alBuscar() {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      estado.q = buscador.value.trim();
      cargar();
    }, ESPERA_BUSQUEDA_MS);
  }

  async function cargar({ mas = false, silencioso = false } = {}) {
    const mio = ++pedido;
    estado.pagina = mas ? estado.pagina + 1 : 0;
    if (!mas && !silencioso) montar(filas, Array.from({ length: 6 }, () => h("div", { class: "esqueleto" })));
    try {
      const r = await api.leads({ etapa: estado.etapa, q: estado.q, pagina: estado.pagina });
      if (mio !== pedido) return; // llegó una respuesta más nueva
      estado.leads = mas ? [...estado.leads, ...r.leads] : r.leads;
      estado.total = r.total;
      estado.conteos = r.conteos;
      exportar.href = api.enlaceExportar({ etapa: estado.etapa, q: estado.q });
      pintarEmbudo();
      pintarFilas();
    } catch (e) {
      if (mio === pedido) avisar(e.message, { error: true });
    }
  }

  function pintarEmbudo() {
    const todos = Object.values(estado.conteos).reduce((a, b) => a + b, 0);
    total.textContent = String(todos);
    const filtro = (valor, texto, cuenta) =>
      h("button", {
        type: "button",
        class: `filtro${valor ? "" : " todos"}`,
        style: valor ? { "--c": colorEtapa(valor) } : {},
        "aria-pressed": String(estado.etapa === valor),
        onclick: () => { estado.etapa = valor; cargar(); },
      }, texto, h("i", {}, cuenta));
    montar(embudo,
      filtro("", "Todos", todos),
      ETAPAS.filter(([e]) => estado.conteos[e] || estado.etapa === e).map(([e, nombre]) => filtro(e, nombre, estado.conteos[e] ?? 0)),
    );
  }

  function pintarFilas() {
    if (!estado.leads.length) {
      montar(filas, h("div", { class: "vacio" },
        h("img", { src: "/img/emblema-256.png", alt: "" }),
        estado.q || estado.etapa
          ? [h("strong", {}, "Nada por aquí"), h("span", {}, "Prueba con otra búsqueda o quita el filtro.")]
          : [h("strong", {}, "Aún no hay clientes"), h("span", {}, "Cuando alguien converse con la asesora, aparecerá aquí al instante.")],
      ));
      return;
    }
    montar(filas,
      estado.leads.map(fila),
      estado.leads.length < estado.total && h("button", { type: "button", class: "btn btn-suave mas", onclick: () => cargar({ mas: true }) }, `Ver más (${estado.total - estado.leads.length})`),
    );
  }

  function fila(l) {
    const c = l.ultima_cotizacion ?? {};
    const detalle = c.servicio_nombre
      ? `${c.servicio_nombre} · ${pesosCorto(c.precio_min_cop)}–${pesosCorto(c.precio_max_cop)}`
      : l.negocio || l.necesidad || l.telefono || "Sin detalles todavía";
    return h("button", {
      type: "button",
      class: "fila",
      role: "listitem",
      "data-id": l.id,
      "aria-current": String(l.id === estado.seleccionado),
      onclick: () => abrir(l.id),
    },
      h("span", { class: "avatar", "data-canal": l.canal }, iniciales(l.nombre), l.prioridad === "alta" && h("span", { class: "fuego", title: "Prioridad alta" }, "🔥")),
      h("span", { class: "fila-info" },
        h("span", { class: "fila-nombre" }, h("span", {}, l.nombre)),
        h("span", { class: "fila-detalle" }, detalle),
      ),
      h("span", { class: "fila-meta" },
        h("time", { datetime: l.actualizado_en }, haceCuanto(l.actualizado_en)),
        h("span", { class: "pildora", style: { "--c": colorEtapa(l.etapa) } }, nombreEtapa(l.etapa)),
      ),
    );
  }

  function abrir(id, { empujar = true } = {}) {
    estado.seleccionado = id;
    for (const f of filas.querySelectorAll(".fila")) f.setAttribute("aria-current", String(f.dataset.id === id));
    if (empujar) alNavegar(id);
    if (!id) {
      raiz.classList.remove("con-ficha");
      montar(panel, h("div", { class: "ficha-vacia" },
        h("img", { src: "/img/emblema-256.png", alt: "" }),
        h("strong", {}, "Elige un cliente"),
        h("span", {}, "Usa ", h("kbd", {}, "J"), " y ", h("kbd", {}, "K"), " para moverte, ", h("kbd", {}, "/"), " para buscar."),
      ));
      return;
    }
    raiz.classList.add("con-ficha");
    crearFicha(panel, id, {
      alVolver: () => abrir(null),
      alCambiar: () => cargar({ silencioso: true }),
      alBorrar: () => { abrir(null); cargar({ silencioso: true }); },
    });
  }

  function mover(paso) {
    if (!estado.leads.length) return;
    const i = estado.leads.findIndex((l) => l.id === estado.seleccionado);
    const siguiente = estado.leads[Math.min(Math.max(i + paso, 0), estado.leads.length - 1)];
    if (!siguiente) return;
    abrir(siguiente.id);
    filas.querySelector(`[data-id="${CSS.escape(siguiente.id)}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function teclado(e) {
    const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "") || document.querySelector("dialog[open]");
    if (e.key === "Escape" && document.activeElement === buscador) { buscador.blur(); return; }
    if (escribiendo || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); buscador.focus(); }
    else if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); mover(1); }
    else if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); mover(-1); }
    else if (e.key === "Escape") abrir(null);
  }
  document.addEventListener("keydown", teclado);

  // Al volver a la pestaña, la bandeja se pone al día sola.
  const alVolverVisible = () => document.visibilityState === "visible" && cargar({ silencioso: true });
  document.addEventListener("visibilitychange", alVolverVisible);

  cargar();
  abrir(estado.seleccionado, { empujar: false });

  return {
    irA: (id) => abrir(id, { empujar: false }),
    destruir: () => {
      document.removeEventListener("keydown", teclado);
      document.removeEventListener("visibilitychange", alVolverVisible);
    },
  };
}
