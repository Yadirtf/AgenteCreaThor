// Simulador del editor de reglas: un caso de ejemplo y su precio antes y después de tus cambios.
import { api } from "./api.js";
import { h, montar } from "./dom.js";
import { pesos } from "./formato.js";

const OPCIONES = [
  ["usuarios", "Usuarios", [["Menos de 100", "50"], ["100 a 499", "200"], ["500 o más", "800"]]],
  ["integraciones", "Integraciones", [["Ninguna", "0"], ["1 o 2", "1"], ["3 o más", "3"]]],
  ["sedes", "Sedes", [["Una", "1"], ["Dos o más", "2"]]],
  ["urgencia", "Entrega", [["Normal", "normal"], ["Urgente", "alta"]]],
];
const MARCAS = [["pagos", "Pagos en línea"], ["diseno_personalizado", "Diseño a la medida"], ["mantenimiento", "Mantenimiento"]];

export function crearSimulador(servicios, leerCambios) {
  const caso = { servicio: servicios[0]?.id ?? "", requisitos: { usuarios: "50", integraciones: "0", sedes: "1", urgencia: "normal", pagos: "no", diseno_personalizado: "no", mantenimiento: "no" } };
  const resultado = h("div", { class: "sim-resultado", "aria-live": "polite" });
  let espera = null;
  let pedido = 0;

  const selector = (etiqueta, valor, opciones, alCambiar) => {
    const s = h("select", { "aria-label": etiqueta }, opciones.map(([t, v]) => h("option", { value: v }, t)));
    s.value = valor;
    s.addEventListener("change", () => { alCambiar(s.value); actualizar(); });
    return h("label", { class: "campo" }, h("span", {}, etiqueta), s);
  };

  const fila = (titulo, e, otra) => {
    const cambio = otra ? e.precio_min_cop - otra.precio_min_cop : 0;
    return h("div", { class: `sim-fila${otra ? " borrador" : ""}` },
      h("span", {}, titulo),
      h("strong", {}, `${pesos(e.precio_min_cop)} a ${pesos(e.precio_max_cop)}`),
      h("small", {}, `${e.semanas} semanas`, otra && cambio ? h("b", { class: cambio > 0 ? "sube" : "baja" }, ` · ${cambio > 0 ? "+" : "−"}${pesos(Math.abs(cambio))}`) : null),
    );
  };

  async function calcular() {
    const mio = ++pedido;
    try {
      const r = await api.probarReglas({ ...caso, cambios: leerCambios() });
      if (mio !== pedido) return;
      montar(resultado, fila("Con lo guardado", r.actual), fila("Con tus cambios", r.borrador, r.actual),
        h("ul", { class: "sim-reglas" }, r.borrador.reglas_aplicadas.map((t) => h("li", {}, t))));
    } catch (e) {
      if (mio === pedido) montar(resultado, h("p", { class: "nada" }, e.message));
    }
  }

  function actualizar() {
    clearTimeout(espera);
    espera = setTimeout(calcular, 250);
  }

  const nodo = h("aside", { class: "tarjeta simulador" },
    h("h2", {}, "Probar con un caso"),
    h("div", { class: "sim-campos" },
      selector("Servicio", caso.servicio, servicios.map((s) => [s.nombre, s.id]), (v) => { caso.servicio = v; }),
      OPCIONES.map(([clave, etiqueta, ops]) => selector(etiqueta, caso.requisitos[clave], ops, (v) => { caso.requisitos[clave] = v; })),
    ),
    h("div", { class: "sim-marcas" }, MARCAS.map(([clave, etiqueta]) => {
      const c = h("input", { type: "checkbox" });
      c.addEventListener("change", () => { caso.requisitos[clave] = c.checked ? "si" : "no"; actualizar(); });
      return h("label", { class: "interruptor" }, c, h("span", {}, etiqueta));
    })),
    resultado,
  );
  calcular();
  return { nodo, actualizar };
}
