// Reglas de precio: encender o apagar cada regla, ajustar sus porcentajes y semanas, y ver el efecto.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { crearSimulador } from "./reglas_simulador.js";

const NOMBRE_AJUSTE = { recargo_pct: "Recargo", margen_extra_pct: "Margen extra", semanas_extra: "Semanas extra" };

/** Si la explicación decía el número anterior («+20 %»), se actualiza sola. */
function explicacionConNumero(texto, antes, ahora) {
  const patron = new RegExp(`([+−-]?)${antes}(\\s?%)`);
  return patron.test(texto) ? texto.replace(patron, `$1${ahora}$2`) : texto;
}

export function crearReglas(contenedor) {
  let reglas = [];
  let guardado = ""; // cambios tal como están en el servidor
  let instantanea = ""; // reglas completas al último guardado (para «Descartar»)
  let simulador = null;
  const lista = h("div", { class: "reglas" }, h("div", { class: "esqueleto", style: { height: "320px" } }));
  const lateral = h("div");
  const barra = h("div", { class: "barra-guardar", hidden: true },
    h("span", {}, "Cambios sin guardar: aún no afectan a los clientes"),
    h("button", { type: "button", class: "btn btn-suave", onclick: descartar }, "Descartar"),
    h("button", { type: "button", class: "btn btn-oro", onclick: enviar }, "Guardar cambios"),
  );
  montar(contenedor, h("div", { class: "reglas-rejilla" }, h("div", {}, lista, barra), lateral));

  const cambios = () => Object.fromEntries(reglas.map((r) => [r.id, { activa: r.activa, explicacion: r.explicacion, valores: r.ajustes.map((a) => a.valor) }]));
  const sucio = () => JSON.stringify(cambios()) !== guardado;
  const tocar = () => { barra.hidden = !sucio(); simulador?.actualizar(); };

  function ajuste(r, a, texto) {
    const entrada = h("input", { type: "number", inputmode: "numeric", min: String(a.min), max: String(a.max), step: "1", "aria-label": `${NOMBRE_AJUSTE[a.hecho]} de ${r.id}` });
    entrada.value = String(a.valor);
    entrada.addEventListener("input", () => {
      const v = Math.round(Number(entrada.value));
      if (!Number.isFinite(v) || v < a.min || v > a.max) return entrada.setAttribute("aria-invalid", "true");
      entrada.removeAttribute("aria-invalid");
      if (a.hecho === "recargo_pct") {
        r.explicacion = explicacionConNumero(r.explicacion, a.valor, v);
        texto.value = r.explicacion;
      }
      a.valor = v;
      tocar();
    });
    return h("label", { class: "regla-ajuste" },
      h("span", {}, NOMBRE_AJUSTE[a.hecho]),
      h("span", { class: "con-unidad" }, entrada, h("i", {}, a.unidad)),
      a.valor !== a.original ? h("small", {}, `antes ${a.original}`) : null,
    );
  }

  function tarjeta(r) {
    const activa = h("input", { type: "checkbox", role: "switch", "aria-label": `Regla ${r.id} activa` });
    activa.checked = r.activa;
    const texto = h("input", { class: "regla-texto", maxlength: "160", "aria-label": `Explicación de ${r.id}` });
    texto.value = r.explicacion;
    texto.addEventListener("input", () => { r.explicacion = texto.value; tocar(); });
    const nodo = h("article", { class: `tarjeta regla${r.activa ? "" : " apagado"}` },
      h("header", { class: "regla-cabecera" },
        h("span", { class: "regla-id" }, r.id),
        texto,
        h("label", { class: "interruptor" }, activa, h("span", {}, "Activa")),
      ),
      h("div", { class: "regla-cuando" }, h("span", {}, "Se aplica si"), r.condiciones.map((c) => h("code", {}, c))),
      r.ajustes.length ? h("div", { class: "regla-ajustes" }, r.ajustes.map((a) => ajuste(r, a, texto))) : null,
    );
    activa.addEventListener("change", () => { r.activa = activa.checked; nodo.classList.toggle("apagado", !r.activa); tocar(); });
    return nodo;
  }

  function pintar() {
    montar(lista, reglas.map(tarjeta));
    barra.hidden = !sucio();
  }

  async function cargar() {
    const [{ reglas: r }, { servicios }] = await Promise.all([api.reglas(), api.servicios()]);
    reglas = r;
    fijar();
    pintar();
    simulador = crearSimulador(servicios.filter((s) => s.activo), cambios);
    montar(lateral, simulador.nodo);
  }

  function fijar() {
    guardado = JSON.stringify(cambios());
    instantanea = JSON.stringify(reglas);
  }

  function descartar() {
    reglas = JSON.parse(instantanea);
    pintar();
    simulador?.actualizar();
  }

  async function enviar() {
    try {
      await api.guardarReglas(cambios());
      fijar();
      tocar();
      avisar("Reglas guardadas ✓ Las próximas cotizaciones ya las usan");
    } catch (e) {
      avisar(e.message, { error: true, ms: 6000 });
    }
  }

  const antesDeSalir = (e) => { if (sucio()) e.preventDefault(); };
  window.addEventListener("beforeunload", antesDeSalir);
  cargar().catch((e) => avisar(e.message, { error: true }));
  return { destruir: () => window.removeEventListener("beforeunload", antesDeSalir) };
}
