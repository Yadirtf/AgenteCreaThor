// Avisos flotantes («Etapa cambiada · Deshacer») y confirmaciones con <dialog>.
import { h } from "./dom.js";

export function avisar(texto, { accion, alHacer, error = false, ms = 4200 } = {}) {
  const zona = document.getElementById("avisos");
  const aviso = h("div", { class: `aviso${error ? " error" : ""}`, role: error ? "alert" : "status" }, h("span", {}, texto));
  const cerrar = () => aviso.isConnected && aviso.replaceWith();
  if (accion) aviso.append(h("button", { type: "button", onclick: () => { cerrar(); alHacer?.(); } }, accion));
  zona.append(aviso);
  setTimeout(cerrar, ms);
}

/** Pregunta antes de algo que no se puede deshacer. Resuelve true si confirma. */
export function confirmar({ titulo, texto, boton, peligro = false }) {
  return new Promise((resolver) => {
    const dialogo = h("dialog", {},
      h("form", { method: "dialog", class: "dialogo" },
        h("h2", {}, titulo),
        h("p", {}, texto),
        h("div", { class: "dialogo-acciones" },
          h("button", { class: "btn btn-suave", value: "no", autofocus: true }, "Cancelar"),
          h("button", { class: `btn ${peligro ? "btn-peligro" : "btn-oro"}`, value: "si" }, boton),
        ),
      ),
    );
    dialogo.addEventListener("close", () => {
      resolver(dialogo.returnValue === "si");
      dialogo.replaceWith();
    });
    document.body.append(dialogo);
    dialogo.showModal();
  });
}

export async function copiar(texto, mensaje = "Copiado ✓") {
  try {
    await navigator.clipboard.writeText(texto);
    avisar(mensaje, { ms: 1800 });
  } catch (_) {
    avisar("No se pudo copiar", { error: true });
  }
}
