// Contenido de las pestañas de la ficha: resumen, conversación y notas.
import { api } from "./api.js";
import { avisar, copiar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { dia, fechaCompleta, fechaCorta, haceCuanto, hora, mes, numeroDia, pesos } from "./formato.js";

const MODALIDADES = { videollamada: "Videollamada", presencial_villagarzon: "Presencial · Villagarzón", presencial_mocoa: "Presencial · Mocoa" };
const sinId = (regla) => regla.replace(/^[A-Z]+\d+:\s*/, "");

export function seccionResumen(f) {
  const l = f.lead;
  return h("div", { class: "tarjetas" },
    h("section", { class: "tarjeta tarjeta-ancha" },
      h("h2", {}, "Lo que necesita"),
      h("p", { class: "necesidad" }, l.necesidad || "Todavía no lo ha contado."),
    ),
    h("section", { class: "tarjeta" },
      h("h2", {}, "Perfil"),
      h("dl", { class: "lista-def" },
        h("dt", {}, "Negocio"), h("dd", {}, l.negocio || "—"),
        h("dt", {}, "Presupuesto"), h("dd", {}, l.presupuesto_cop ? pesos(l.presupuesto_cop) : "No lo dijo"),
        h("dt", {}, "Urgencia"), h("dd", {}, l.urgencia === "alta" ? "Alta" : "Normal"),
        h("dt", {}, "Decide la compra"), h("dd", {}, l.es_decisor ? "Sí" : "No o no lo dijo"),
      ),
    ),
    h("section", { class: "tarjeta" },
      h("h2", {}, "Por qué este puntaje"),
      h("div", { class: "puntaje" },
        h("div", { class: "anillo", style: { "--p": String(l.puntaje) } }, h("span", {}, l.puntaje)),
        h("p", {}, l.calificado ? "Calificado: vale la pena darle prioridad." : "Aún no califica; falta información o interés."),
      ),
      l.explicacion.length ? h("ul", { class: "razones" }, l.explicacion.map((r) => h("li", {}, sinId(r)))) : null,
    ),
    h("section", { class: "tarjeta tarjeta-ancha" },
      h("h2", {}, "Cotizaciones"),
      f.cotizaciones.length ? f.cotizaciones.map(cotizacion) : h("p", { class: "nada" }, "Sin cotizaciones todavía."),
    ),
    h("section", { class: "tarjeta tarjeta-ancha" },
      h("h2", {}, "Reuniones"),
      f.citas.length ? f.citas.map(cita) : h("p", { class: "nada" }, "Sin reuniones agendadas."),
    ),
  );
}

function cotizacion(c) {
  const url = c.enlace ? `${location.origin}/c/${c.enlace}` : null;
  return h("div", { class: "cotizacion" },
    h("div", {},
      h("strong", {}, `${pesos(c.precio_min_cop)} – ${pesos(c.precio_max_cop)}`),
      h("small", {}, `${c.servicio_nombre} · ${c.semanas} semanas · ${c.id} · ${fechaCorta(c.creada_en)}${c.requiere_revision ? " · requiere tu revisión" : ""}`),
    ),
    url && h("div", { class: "cotizacion-acciones" },
      h("a", { class: "btn btn-suave btn-icono", href: url, target: "_blank", rel: "noopener", title: "Ver como el cliente", "aria-label": "Ver como el cliente" }, icono("abrir")),
      h("button", { type: "button", class: "btn btn-suave btn-icono", title: "Copiar enlace para el cliente", "aria-label": "Copiar enlace", onclick: () => copiar(url, "Enlace copiado ✓") }, icono("copiar")),
    ),
  );
}

function cita(c) {
  return h("div", { class: `cita${c.estado === "cancelada" ? " cancelada" : ""}` },
    h("span", { class: "cita-fecha" }, h("small", {}, mes(c.inicio)), numeroDia(c.inicio)),
    h("div", {}, h("strong", {}, fechaCompleta(c.inicio)), h("small", { class: "nada" }, ` · ${MODALIDADES[c.modalidad] ?? c.modalidad}`)),
  );
}

export function seccionConversacion(f) {
  if (!f.conversacion.length) {
    return h("div", { class: "conversacion" }, h("p", { class: "nada" }, "No hay conversación guardada (se borran a los 30 días, y las anteriores al panel no se guardaban)."));
  }
  const nodos = [];
  let diaAnterior = "";
  for (const linea of f.conversacion) {
    const iso = new Date(linea.en).toISOString();
    const d = dia(iso);
    if (d !== diaAnterior) nodos.push(h("span", { class: "separador-dia" }, d));
    diaAnterior = d;
    nodos.push(h("div", { class: `globo ${linea.de}`, title: hora(iso) }, linea.texto));
  }
  return h("div", { class: "conversacion" }, nodos);
}

export function seccionNotas(f, eventos) {
  const lista = h("div");
  const pintarLista = () =>
    montar(lista, f.notas.length ? f.notas.map(nota) : h("p", { class: "nada" }, "Anota acuerdos, objeciones o lo que no quieras olvidar."));

  function nota(n) {
    return h("div", { class: "nota" }, n.texto,
      h("time", { datetime: n.creada_en }, haceCuanto(n.creada_en)),
      h("button", { type: "button", "aria-label": "Borrar nota", title: "Borrar nota", onclick: () => borrar(n) }, icono("basura")),
    );
  }

  async function borrar(n) {
    const i = f.notas.indexOf(n);
    f.notas.splice(i, 1);
    pintarLista();
    try {
      await api.borrarNota(f.lead.id, n.id);
    } catch (e) {
      f.notas.splice(i, 0, n);
      pintarLista();
      avisar(e.message, { error: true });
    }
  }

  const texto = h("textarea", { placeholder: "Nueva nota… (Ctrl + Enter para guardar)", maxlength: "2000", "aria-label": "Nueva nota" });
  const boton = h("button", { type: "submit", class: "btn btn-oro" }, "Guardar nota");
  texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.requestSubmit();
  });
  const form = h("form", { class: "notas-form", onsubmit: async (e) => {
    e.preventDefault();
    const valor = texto.value.trim();
    if (!valor) return texto.focus();
    boton.disabled = true;
    try {
      f.notas.unshift(await api.agregarNota(f.lead.id, valor));
      texto.value = "";
      pintarLista();
      eventos.alCambiar();
    } catch (err) {
      avisar(err.message, { error: true });
    } finally {
      boton.disabled = false;
    }
  } }, texto, h("div", {}, h("span", {}, "Solo tú ves las notas."), boton));

  pintarLista();
  return h("div", {}, form, lista);
}
