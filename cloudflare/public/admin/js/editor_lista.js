// Editor de listas (catálogo, portafolio): tarjetas con campos, ordenar, agregar, quitar y
// una barra «Guardar cambios» que aparece solo cuando hay algo sin guardar.
import { avisar, confirmar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";

/**
 * campos: [{ clave, etiqueta, tipo: "texto"|"area"|"pesos"|"entero"|"etiquetas"|"interruptor", ancho?: "completo", ayuda?, max? }]
 * titulo(item) → texto de la cabecera de cada tarjeta.
 */
export function editorLista(contenedor, { items, campos, titulo, nuevo, guardar, textoAgregar, interruptor }) {
  let lista = structuredClone(items);
  let guardado = JSON.stringify(lista);
  const tarjetas = h("div", { class: "editor-lista" });
  const barra = h("div", { class: "barra-guardar", hidden: true },
    h("span", {}, "Tienes cambios sin guardar"),
    h("button", { type: "button", class: "btn btn-suave", onclick: descartar }, "Descartar"),
    h("button", { type: "button", class: "btn btn-oro", onclick: enviar }, "Guardar cambios"),
  );

  const sucio = () => JSON.stringify(lista) !== guardado;
  const revisar = () => { barra.hidden = !sucio(); };

  function campo(item, c) {
    const id = `c-${Math.random().toString(36).slice(2)}`;
    const valor = item[c.clave];
    let entrada;
    if (c.tipo === "area") entrada = h("textarea", { id, rows: "3", maxlength: c.max ?? 500 });
    else if (c.tipo === "etiquetas") entrada = h("input", { id, placeholder: "separadas por comas" });
    else if (c.tipo === "pesos" || c.tipo === "entero") entrada = h("input", { id, inputmode: "numeric" });
    else entrada = h("input", { id, maxlength: c.max ?? 120 });
    entrada.value = c.tipo === "etiquetas" ? (valor ?? []).join(", ") : c.tipo === "pesos" ? Number(valor || 0).toLocaleString("es-CO") : (valor ?? "");
    entrada.addEventListener("input", () => {
      const v = entrada.value;
      if (c.tipo === "etiquetas") item[c.clave] = v.split(",").map((x) => x.trim()).filter(Boolean);
      else if (c.tipo === "pesos" || c.tipo === "entero") item[c.clave] = Number(v.replace(/\D/g, "")) || 0;
      else item[c.clave] = v;
      if (c.clave === "nombre" || c.clave === "titulo") pintar(false);
      revisar();
    });
    if (c.tipo === "pesos") entrada.addEventListener("blur", () => { entrada.value = Number(item[c.clave] || 0).toLocaleString("es-CO"); });
    return h("label", { class: `campo${c.ancho === "completo" ? " campo-completo" : ""}`, for: id },
      h("span", {}, c.etiqueta), c.tipo === "pesos" ? h("span", { class: "con-prefijo" }, h("i", {}, "$"), entrada) : entrada, c.ayuda && h("small", {}, c.ayuda));
  }

  function mover(i, paso) {
    const j = i + paso;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    pintar();
    revisar();
  }

  async function quitar(i) {
    if (!(await confirmar({ titulo: `¿Quitar «${titulo(lista[i]) || "este elemento"}»?`, texto: "Se quita al guardar los cambios.", boton: "Quitar", peligro: true }))) return;
    lista.splice(i, 1);
    pintar();
    revisar();
  }

  // Solo se redibujan las cabeceras al escribir el nombre (así no se pierde el foco).
  const cabeceras = [];
  function pintar(todo = true) {
    if (!todo) {
      cabeceras.forEach((el, i) => { el.textContent = titulo(lista[i]) || "Sin nombre"; });
      return;
    }
    cabeceras.length = 0;
    montar(tarjetas, lista.map((item, i) => {
      const nombre = h("h3", {}, titulo(item) || "Sin nombre");
      cabeceras.push(nombre);
      const activo = h("input", { type: "checkbox", role: "switch" });
      activo.checked = Boolean(item[interruptor.clave]);
      activo.addEventListener("change", () => { item[interruptor.clave] = activo.checked; tarjeta.classList.toggle("apagado", !activo.checked); revisar(); });
      const tarjeta = h("article", { class: `tarjeta editor-item${item[interruptor.clave] ? "" : " apagado"}` },
        h("header", { class: "editor-cabecera" },
          nombre,
          h("label", { class: "interruptor" }, activo, h("span", {}, interruptor.etiqueta)),
          h("div", { class: "editor-acciones" },
            h("button", { type: "button", class: "btn btn-suave btn-icono", "aria-label": "Subir", title: "Subir", disabled: i === 0, onclick: () => mover(i, -1) }, icono("subir")),
            h("button", { type: "button", class: "btn btn-suave btn-icono", "aria-label": "Bajar", title: "Bajar", disabled: i === lista.length - 1, onclick: () => mover(i, 1) }, icono("bajar")),
            h("button", { type: "button", class: "btn btn-suave btn-icono", "aria-label": "Quitar", title: "Quitar", onclick: () => quitar(i) }, icono("basura")),
          ),
        ),
        h("div", { class: "editor-campos" }, campos.map((c) => campo(item, c))),
      );
      return tarjeta;
    }),
    h("button", { type: "button", class: "agregar", onclick: () => { lista.push(nuevo()); pintar(); revisar(); tarjetas.lastElementChild?.previousElementSibling?.querySelector("input:not([type=checkbox])")?.focus(); } }, icono("mas"), textoAgregar));
  }

  function descartar() {
    lista = JSON.parse(guardado);
    pintar();
    revisar();
  }

  async function enviar() {
    try {
      lista = await guardar(lista);
      guardado = JSON.stringify(lista);
      pintar();
      revisar();
      avisar("Cambios guardados ✓");
    } catch (e) {
      avisar(e.message, { error: true, ms: 6000 });
    }
  }

  const antesDeSalir = (e) => { if (sucio()) e.preventDefault(); };
  window.addEventListener("beforeunload", antesDeSalir);
  pintar();
  montar(contenedor, tarjetas, barra);
  return { destruir: () => window.removeEventListener("beforeunload", antesDeSalir), sucio };
}
