// Ficha del cliente: cabecera con acciones, embudo de etapas y pestañas.
import { api } from "./api.js";
import { avisar, confirmar, copiar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { ETAPAS, colorEtapa, haceCuanto, iniciales, nombreCanal, nombreEtapa, numeroWhatsapp } from "./formato.js";
import { seccionConversacion } from "./conversacion.js";
import { seccionNotas, seccionResumen } from "./ficha_secciones.js";
import { seccionPropuesta } from "./propuesta.js";

let pedidoActual = 0;

export async function crearFicha(contenedor, id, eventos) {
  const mio = ++pedidoActual;
  montar(contenedor, h("div", { class: "ficha" }, h("div", { class: "esqueleto", style: { height: "120px" } }), h("div", { class: "esqueleto", style: { height: "320px" } })));
  let f;
  try {
    f = await api.ficha(id);
  } catch (e) {
    if (mio !== pedidoActual) return;
    avisar(e.message, { error: true });
    eventos.alVolver();
    return;
  }
  if (mio !== pedidoActual) return; // el usuario ya eligió otro cliente
  pintar(contenedor, f, eventos);
}

function mensajeWhatsapp(f) {
  const nombre = f.lead.nombre.split(/\s+/)[0];
  const c = f.cotizaciones[0];
  return c
    ? `Hola ${nombre}, te escribe Yadir de CreaThor. Vi tu cotización de ${c.servicio_nombre} y me gustaría ayudarte a aterrizarla. ¿Cuándo te queda bien hablar?`
    : `Hola ${nombre}, te escribe Yadir de CreaThor. Vi que nos escribiste y quiero ayudarte con tu proyecto. ¿Cuándo te queda bien hablar?`;
}

function pintar(contenedor, f, eventos) {
  const l = f.lead;
  const numero = numeroWhatsapp(l.telefono);
  let pestana = (l.pidio_humano || f.atendida) && f.conversacion.length ? "conversacion" : "resumen";

  const etapas = h("div", { class: "etapas", role: "group", "aria-label": "Etapa del cliente" });
  const pintarEtapas = () =>
    montar(etapas, ETAPAS.map(([e, nombre]) =>
      h("button", { type: "button", style: { "--c": colorEtapa(e) }, "aria-pressed": String(l.etapa === e), onclick: () => cambiarEtapa(e) }, nombre)));

  async function cambiarEtapa(nueva, { deshacer = true } = {}) {
    if (nueva === l.etapa) return;
    const anterior = l.etapa;
    l.etapa = nueva;
    pintarEtapas();
    try {
      await api.cambiarEtapa(l.id, nueva);
      eventos.alCambiar();
      if (deshacer) avisar(`Movido a «${nombreEtapa(nueva)}»`, { accion: "Deshacer", alHacer: () => cambiarEtapa(anterior, { deshacer: false }) });
    } catch (e) {
      l.etapa = anterior;
      pintarEtapas();
      avisar(e.message, { error: true });
    }
  }

  const cuerpo = h("div");
  const pestanas = h("div", { class: "pestanas", role: "tablist" });
  const PESTANAS = [
    ["resumen", "Resumen", null, () => seccionResumen(f)],
    ["propuesta", "Propuesta", null, () => seccionPropuesta(f, eventos)],
    ["conversacion", "Conversación", f.conversacion.filter((x) => x.de === "cliente").length, () => seccionConversacion(f)],
    ["notas", "Notas", f.notas.length, () => seccionNotas(f, eventos)],
  ];
  const pintarPestanas = () => {
    montar(pestanas, PESTANAS.map(([clave, nombre, cuenta]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(pestana === clave), onclick: () => { pestana = clave; pintarPestanas(); } },
        nombre, cuenta ? h("i", {}, cuenta) : null)));
    montar(cuerpo, PESTANAS.find(([clave]) => clave === pestana)[3]());
  };

  async function borrar() {
    const ok = await confirmar({
      titulo: `¿Borrar todos los datos de ${l.nombre}?`,
      texto: "Se eliminan para siempre su ficha, cotizaciones (y sus enlaces), citas, notas y conversación. Úsalo cuando el cliente lo pida (Ley 1581).",
      boton: "Borrar para siempre",
      peligro: true,
    });
    if (!ok) return;
    try {
      await api.borrarCliente(l.id);
      avisar("Datos borrados");
      eventos.alBorrar();
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  pintarEtapas();
  pintarPestanas();
  montar(contenedor, h("article", { class: "ficha" },
    h("button", { type: "button", class: "btn btn-suave ficha-volver", onclick: eventos.alVolver }, icono("volver"), "Clientes"),
    h("header", { class: "ficha-cabecera" },
      h("span", { class: "avatar", "data-canal": l.canal }, iniciales(l.nombre)),
      h("div", { class: "ficha-quien" },
        h("h1", {}, l.nombre, l.prioridad === "alta" ? " 🔥" : ""),
        h("p", {}, [l.negocio, `llegó por ${nombreCanal(l.canal)} ${haceCuanto(l.creado_en)}`].filter(Boolean).join(" · ")),
      ),
      h("div", { class: "ficha-acciones" },
        numero && h("a", { class: "btn btn-whatsapp", href: `https://wa.me/${numero}?text=${encodeURIComponent(mensajeWhatsapp(f))}`, target: "_blank", rel: "noopener" }, icono("whatsapp"), "Escribir"),
        l.telefono && h("button", { type: "button", class: "btn btn-suave btn-icono", title: "Copiar teléfono", "aria-label": "Copiar teléfono", onclick: () => copiar(l.telefono, "Teléfono copiado ✓") }, icono("copiar")),
      ),
    ),
    h("ul", { class: "datos-rapidos" },
      h("li", {}, "Teléfono ", h("b", {}, l.telefono || "—")),
      h("li", {}, "Puntaje ", h("b", {}, `${l.puntaje}/100`)),
      l.pidio_humano && h("li", {}, "🙋 ", h("b", {}, "Pidió hablar contigo")),
      h("li", {}, "Ref. ", h("b", {}, l.id)),
    ),
    etapas,
    pestanas,
    cuerpo,
    h("div", { class: "zona-peligro" },
      h("span", {}, h("strong", {}, "Borrar datos del cliente"), "Para cuando el cliente pida eliminar su información."),
      h("button", { type: "button", class: "btn btn-suave", onclick: borrar }, icono("basura"), "Borrar"),
    ),
  ));
  contenedor.scrollTop = 0;
}
