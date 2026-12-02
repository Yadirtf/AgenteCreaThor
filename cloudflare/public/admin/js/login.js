// Pantalla de entrada: una sola clave, con mostrar/ocultar y errores claros.
import { api } from "./api.js";
import { h, icono, montar } from "./dom.js";

export function pantallaEntrada(contenedor, { configurado, alEntrar }) {
  if (!configurado) {
    montar(contenedor, h("main", { class: "entrada" }, h("div", { class: "entrada-caja" },
      h("img", { src: "/img/emblema-256.png", alt: "" }),
      h("h1", {}, "Panel ", h("b", {}, "CreaThor")),
      h("p", {}, "El panel aún no está activado."),
      h("div", { class: "entrada-config" },
        h("p", {}, "Crea el secreto ", h("code", {}, "ADMIN_CLAVE"), " (mínimo 12 caracteres) en GitHub, en el entorno ", h("code", {}, "produccion"), ", y vuelve a desplegar."),
      ),
    )));
    return;
  }

  const clave = h("input", { id: "clave", type: "password", autocomplete: "current-password", placeholder: "Tu clave de administrador", required: true, "aria-describedby": "error-entrada" });
  const ver = h("button", { type: "button", "aria-label": "Mostrar la clave", onclick: () => {
    const visible = clave.type === "text";
    clave.type = visible ? "password" : "text";
    ver.setAttribute("aria-label", visible ? "Mostrar la clave" : "Ocultar la clave");
    clave.focus();
  } }, icono("ojo"));
  const error = h("p", { id: "error-entrada", class: "entrada-error", role: "alert" });
  const boton = h("button", { class: "btn btn-oro", type: "submit" }, "Entrar");
  const caja = h("form", { class: "entrada-caja", onsubmit: enviar },
    h("img", { src: "/img/emblema-256.png", alt: "" }),
    h("h1", {}, "Panel ", h("b", {}, "CreaThor")),
    h("p", {}, "Tus clientes, cotizaciones y reuniones en un solo lugar."),
    h("label", { class: "lector", for: "clave" }, "Clave"),
    h("div", { class: "campo-clave" }, clave, ver),
    boton,
    error,
    h("p", { class: "entrada-pie" }, "La sesión dura 14 días en este dispositivo."),
  );

  async function enviar(e) {
    e.preventDefault();
    boton.disabled = true;
    boton.textContent = "Entrando…";
    error.textContent = "";
    try {
      await api.entrar(clave.value);
      alEntrar();
    } catch (err) {
      error.textContent = err.message;
      caja.classList.remove("sacudir");
      void caja.offsetWidth; // reinicia la animación
      caja.classList.add("sacudir");
      clave.select();
    } finally {
      boton.disabled = false;
      boton.textContent = "Entrar";
    }
  }

  montar(contenedor, h("main", { class: "entrada" }, caja));
  clave.focus();
}
