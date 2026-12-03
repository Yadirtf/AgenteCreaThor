// Inicio: cómo va el negocio en el periodo elegido (7, 30 o 90 días).
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { ETAPAS, colorEtapa, nombreCanal, pesosCorto } from "./formato.js";
import { barrasDiarias, barrasHorizontales } from "./graficas.js";
import { resumenSalud } from "./sistema.js";

const PERIODOS = [[7, "7 días"], [30, "30 días"], [90, "90 días"]];
let periodo = 30;

const tasa = (parte, total) => (total ? `${Math.round((parte / total) * 100)} %` : "—");

export function crearInicio(contenedor) {
  const cuerpo = h("div");
  const selector = h("div", { class: "segmentos", role: "group", "aria-label": "Periodo" });
  const salud = h("a", { class: "pildora-salud", href: "#/sistema" }, "Revisando el sistema…");
  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera con-control" },
      h("div", {}, h("h1", {}, "Inicio"), h("p", {}, "Cómo va CreaThor, de la conversación a la venta.")),
      h("div", { class: "controles-inicio" }, salud, selector),
    ),
    cuerpo,
  ));

  function pintarSelector() {
    montar(selector, PERIODOS.map(([d, t]) =>
      h("button", { type: "button", "aria-pressed": String(periodo === d), onclick: () => { periodo = d; pintarSelector(); cargar(); } }, t)));
  }

  async function cargar() {
    montar(cuerpo, h("div", { class: "kpis" }, Array.from({ length: 5 }, () => h("div", { class: "esqueleto", style: { height: "104px" } }))));
    try {
      pintar(await api.metricas(periodo));
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  function pintar(m) {
    const t = m.totales;
    const cotizados = ["cotizado", "cita_pendiente", "cita_agendada", "escalado", "negociacion", "ganado", "perdido"].reduce((n, e) => n + (m.embudo[e] ?? 0), 0);
    const conCita = (m.embudo.cita_agendada ?? 0) + (m.embudo.negociacion ?? 0) + (m.embudo.ganado ?? 0);
    const kpi = (etiqueta, valor, nota, destacado = false) =>
      h("div", { class: `kpi${destacado ? " kpi-oro" : ""}` }, h("span", {}, etiqueta), h("strong", {}, valor), nota && h("small", {}, nota));

    montar(cuerpo,
      h("div", { class: "kpis" },
        kpi("Conversaciones", t.conversaciones.toLocaleString("es-CO"), `${t.mensajes.toLocaleString("es-CO")} mensajes`),
        kpi("Clientes nuevos", t.clientes.toLocaleString("es-CO"), t.conversaciones ? `${tasa(t.clientes, t.conversaciones)} de las conversaciones` : "Desde todos los canales"),
        kpi("Cotizaciones", t.cotizaciones.toLocaleString("es-CO"), `${pesosCorto(t.valor_cotizado)} en total (mínimo)`),
        kpi("Con reunión", conCita.toLocaleString("es-CO"), `${tasa(conCita, cotizados)} de los cotizados`),
        kpi("Ganados", t.ganados.toLocaleString("es-CO"), t.valor_ganado ? `${pesosCorto(t.valor_ganado)} estimado` : "Márcalos en Clientes", true),
      ),
      h("div", { class: "tarjetas tarjetas-inicio" },
        h("section", { class: "tarjeta tarjeta-ancha" },
          h("h2", {}, "Conversaciones por día"),
          barrasDiarias(m.serie, "conversaciones"),
        ),
        h("section", { class: "tarjeta" },
          h("h2", {}, "Embudo"),
          barrasHorizontales(ETAPAS.filter(([e]) => m.embudo[e]).map(([e, nombre]) => ({ etiqueta: nombre, valor: m.embudo[e], color: colorEtapa(e) })), "Aún no hay clientes en este periodo."),
        ),
        h("section", { class: "tarjeta" },
          h("h2", {}, "De dónde llegan"),
          barrasHorizontales(Object.entries(m.canales).sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ etiqueta: nombreCanal(c), valor: n })), "Sin clientes en este periodo."),
        ),
        h("section", { class: "tarjeta" },
          h("h2", {}, "Lo más cotizado"),
          barrasHorizontales(m.servicios.map((s) => ({ etiqueta: s.servicio, valor: s.cotizaciones, nota: pesosCorto(s.valor) })), "Sin cotizaciones en este periodo."),
        ),
        h("section", { class: "tarjeta" },
          h("h2", {}, "Uso de la IA hoy"),
          medidor(m.llm.usados, m.llm.tope),
        ),
      ),
    );
  }

  function medidor(usados, tope) {
    const pct = tope > 0 ? Math.min(100, Math.round((usados / tope) * 100)) : 0;
    return h("div", { class: "medidor" },
      h("div", { class: "medidor-barra", role: "meter", "aria-valuemin": "0", "aria-valuemax": String(tope), "aria-valuenow": String(usados), "aria-label": "Mensajes a la IA hoy" },
        h("span", { style: { width: `${pct}%` }, class: pct >= 85 ? "alto" : "" })),
      h("p", {}, tope > 0 ? `${usados} de ${tope} mensajes. Al llegar al tope, la asesora sigue en modo guiado.` : `${usados} mensajes (sin tope).`),
    );
  }

  // El estado del sistema llega aparte: consulta a Telegram y no debe frenar las métricas.
  api.salud().then((s) => {
    const r = resumenSalud(s.piezas);
    salud.dataset.estado = r.estado;
    salud.textContent = r.texto;
    salud.title = "Ver el estado del sistema";
  }).catch(() => { salud.textContent = "Estado del sistema"; });

  pintarSelector();
  cargar();
  return { destruir() {} };
}
