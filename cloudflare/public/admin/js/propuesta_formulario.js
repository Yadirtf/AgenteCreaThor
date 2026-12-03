// Formulario de la propuesta: título, valor, alcance (lista), hitos con pagos y condiciones.
import { h } from "./dom.js";
import { pesos } from "./formato.js";

const numero = (v) => Number(String(v).replace(/\D/g, "")) || 0;

function campo(etiqueta, entrada, { completo = false, ayuda, grupo = false } = {}) {
  // Un grupo de varios controles no va dentro de <label> (el clic iría siempre al primero).
  const atributos = { class: `campo${completo ? " campo-completo" : ""}`, ...(grupo ? { role: "group", "aria-label": etiqueta } : {}) };
  return h(grupo ? "div" : "label", atributos, h("span", {}, etiqueta), entrada, ayuda ? h("small", {}, ayuda) : null);
}

/** Lista editable de textos (alcance). */
function listaTextos(valores, alCambiar) {
  const caja = h("div", { class: "lista-textos" });
  const pintar = () => {
    caja.replaceChildren(...valores.map((v, i) => {
      const e = h("input", { maxlength: "200", "aria-label": `Punto ${i + 1} del alcance` });
      e.value = v;
      e.addEventListener("input", () => { valores[i] = e.value; alCambiar(); });
      e.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valores.splice(i + 1, 0, ""); pintar(); alCambiar(); caja.children[i + 1]?.querySelector("input").focus(); } });
      return h("div", { class: "fila-texto" }, e, h("button", { type: "button", class: "quitar", "aria-label": "Quitar", title: "Quitar", onclick: () => { valores.splice(i, 1); pintar(); alCambiar(); } }, "×"));
    }), h("button", { type: "button", class: "agregar-linea", onclick: () => { valores.push(""); pintar(); alCambiar(); caja.lastElementChild.previousElementSibling?.querySelector("input")?.focus(); } }, "+ Agregar punto"));
  };
  pintar();
  return caja;
}

/** Hitos con semanas y % de pago; muestra la suma y el valor de cada pago. */
function tablaHitos(datos, alCambiar) {
  const caja = h("div", { class: "hitos-editor" });
  const pie = h("p", { class: "hitos-suma" });
  const pintarPie = () => {
    const pct = datos.hitos.reduce((t, x) => t + (Number(x.pago_pct) || 0), 0);
    const semanas = datos.hitos.reduce((t, x) => t + (Number(x.semanas) || 0), 0);
    pie.textContent = `${semanas} semanas en total · pagos: ${pct} %${pct === 100 ? " ✓" : " (deben sumar 100 %)"}`;
    pie.classList.toggle("mal", pct !== 100);
    caja.querySelectorAll("[data-valor]").forEach((el, i) => { el.textContent = pesos((datos.valor_cop * (datos.hitos[i]?.pago_pct || 0)) / 100); });
  };
  const pintar = () => {
    caja.replaceChildren(
      h("div", { class: "hito-fila cabeza" }, h("span", {}, "Etapa"), h("span", {}, "Semanas"), h("span", {}, "Pago"), h("span")),
      ...datos.hitos.map((x, i) => {
        const nombre = h("input", { maxlength: "120", "aria-label": `Etapa ${i + 1}` });
        nombre.value = x.nombre;
        nombre.addEventListener("input", () => { x.nombre = nombre.value; alCambiar(); });
        const semanas = h("input", { inputmode: "numeric", "aria-label": `Semanas de la etapa ${i + 1}` });
        semanas.value = String(x.semanas);
        semanas.addEventListener("input", () => { x.semanas = numero(semanas.value); pintarPie(); alCambiar(); });
        const pago = h("input", { inputmode: "numeric", "aria-label": `Porcentaje de pago de la etapa ${i + 1}` });
        pago.value = String(x.pago_pct);
        pago.addEventListener("input", () => { x.pago_pct = Math.min(100, numero(pago.value)); pintarPie(); alCambiar(); });
        return h("div", { class: "hito-fila" }, nombre, semanas,
          h("span", { class: "con-unidad" }, pago, h("i", {}, "%")),
          h("small", { "data-valor": "" }),
          h("button", { type: "button", class: "quitar", "aria-label": "Quitar etapa", title: "Quitar etapa", onclick: () => { datos.hitos.splice(i, 1); pintar(); alCambiar(); } }, "×"));
      }),
      h("button", { type: "button", class: "agregar-linea", onclick: () => { datos.hitos.push({ nombre: "", semanas: 1, pago_pct: 0 }); pintar(); alCambiar(); } }, "+ Agregar etapa"),
      pie,
    );
    pintarPie();
  };
  pintar();
  return { nodo: caja, refrescar: pintarPie };
}

export function formularioPropuesta(datos, { alCambiar, bloqueada }) {
  const texto = (clave, attrs = {}) => {
    const e = h(attrs.filas ? "textarea" : "input", { maxlength: attrs.max ?? "200", rows: attrs.filas });
    e.value = datos[clave] ?? "";
    e.addEventListener("input", () => { datos[clave] = e.value; alCambiar(); });
    return e;
  };
  const valor = h("input", { inputmode: "numeric", "aria-label": "Valor total" });
  valor.value = Number(datos.valor_cop || 0).toLocaleString("es-CO");
  const hitos = tablaHitos(datos, alCambiar);
  valor.addEventListener("input", () => { datos.valor_cop = numero(valor.value); hitos.refrescar(); alCambiar(); });
  valor.addEventListener("blur", () => { valor.value = Number(datos.valor_cop || 0).toLocaleString("es-CO"); });
  const validez = h("input", { inputmode: "numeric" });
  validez.value = String(datos.validez_dias ?? 15);
  validez.addEventListener("input", () => { datos.validez_dias = numero(validez.value); alCambiar(); });

  const form = h("fieldset", { class: "propuesta-form", disabled: bloqueada },
    h("div", { class: "editor-campos" },
      campo("Título", texto("titulo", { max: "120" }), { completo: true }),
      campo("Valor total (COP)", h("span", { class: "con-prefijo" }, h("i", {}, "$"), valor)),
      campo("Vigencia (días)", validez, { ayuda: "Desde que la envías." }),
      campo("Lo que vamos a resolver", texto("resumen", { max: "1500", filas: "3" }), { completo: true }),
      campo("Qué incluye", listaTextos(datos.alcance, alCambiar), { completo: true, grupo: true, ayuda: "Enter agrega otro punto." }),
      campo("Plan de trabajo y pagos", hitos.nodo, { completo: true, grupo: true }),
      campo("Condiciones", texto("condiciones", { max: "1500", filas: "3" }), { completo: true }),
    ),
  );
  return form;
}
