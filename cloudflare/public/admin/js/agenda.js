// Agenda: próximas reuniones a la izquierda; horario semanal y bloqueos a la derecha.
import { api } from "./api.js";
import { avisar, confirmar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { dia, hora, mes, numeroDia } from "./formato.js";
import { editorBloqueos, editorHorario } from "./agenda_editores.js";

const MODALIDADES = { videollamada: "Videollamada", presencial_villagarzon: "Villagarzón", presencial_mocoa: "Mocoa" };
const DIAS_VISIBLES = 21;

export function crearAgenda(contenedor) {
  const citas = h("div", { class: "agenda-citas" });
  const ajustes = h("div", { class: "agenda-ajustes" });
  montar(contenedor, h("div", { class: "seccion-panel agenda" },
    h("header", { class: "seccion-cabecera" }, h("h1", {}, "Agenda"), h("p", {}, "Tus reuniones y los horarios que la asesora ofrece a los clientes.")),
    h("div", { class: "agenda-rejilla" }, citas, ajustes),
  ));

  async function cargar() {
    montar(citas, h("div", { class: "esqueleto", style: { height: "260px" } }));
    try {
      const a = await api.agenda(DIAS_VISIBLES);
      pintarCitas(a.citas);
      montar(ajustes, editorHorario(a.horario), editorBloqueos(a.bloqueos, cargar));
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  function pintarCitas(lista) {
    const proximas = lista.filter((c) => new Date(c.inicio).getTime() > Date.now() - 3600e3);
    if (!proximas.length) {
      montar(citas, h("section", { class: "tarjeta" }, h("h2", {}, "Próximas reuniones"),
        h("div", { class: "vacio vacio-chico" }, h("strong", {}, "Agenda libre"), h("span", {}, "Cuando un cliente agende, la reunión aparecerá aquí."))));
      return;
    }
    const grupos = new Map();
    for (const c of proximas) {
      const d = dia(c.inicio);
      if (!grupos.has(d)) grupos.set(d, []);
      grupos.get(d).push(c);
    }
    montar(citas, h("section", { class: "tarjeta" }, h("h2", {}, "Próximas reuniones"),
      [...grupos].map(([d, del_dia]) => h("div", { class: "grupo-dia" },
        h("h3", {}, d),
        del_dia.map(fila),
      ))));
  }

  function fila(c) {
    const cancelada = c.estado === "cancelada";
    return h("div", { class: `cita-fila${cancelada ? " cancelada" : ""}` },
      h("span", { class: "cita-fecha" }, h("small", {}, mes(c.inicio)), numeroDia(c.inicio)),
      h("div", { class: "cita-info" },
        h("a", { href: `#/clientes/${encodeURIComponent(c.lead_id)}` }, c.nombre),
        h("small", {}, `${hora(c.inicio)} · ${MODALIDADES[c.modalidad] ?? c.modalidad}${cancelada ? " · cancelada" : ""}`),
      ),
      !cancelada && h("button", { type: "button", class: "btn btn-suave btn-chico", onclick: () => cancelar(c) }, "Cancelar"),
    );
  }

  async function cancelar(c) {
    const ok = await confirmar({ titulo: `¿Cancelar la reunión con ${c.nombre}?`, texto: "El espacio vuelve a quedar libre. Avísale al cliente por WhatsApp.", boton: "Cancelar reunión", peligro: true });
    if (!ok) return;
    try {
      await api.cancelarCita(c.id);
      avisar("Reunión cancelada");
      cargar();
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  cargar();
  return { destruir() {} };
}
