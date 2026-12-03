// Postventa dentro de un proyecto: solicitudes de soporte (responder y resolver) y la reseña del cliente.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { haceCuanto } from "./formato.js";

const TIPOS = { fallo: "Algo no funciona", cambio: "Quiere un cambio", duda: "Tiene una duda" };
const ESTADOS = [["abierta", "Recibida"], ["en_curso", "En revisión"], ["resuelta", "Resuelta"]];

function solicitud(s, alGuardar) {
  const respuesta = h("textarea", { maxlength: "2000", rows: "2", placeholder: "Tu respuesta: el cliente la ve en su portal.", "aria-label": "Respuesta" });
  respuesta.value = s.respuesta;
  let estado = s.estado;
  const botones = ESTADOS.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(v === estado), onclick: () => {
    estado = v;
    for (const b of botones) b.setAttribute("aria-pressed", String(b.dataset.v === v));
  }, "data-v": v }, t));
  const guardar = h("button", { type: "submit", class: "btn btn-oscuro btn-chico" }, "Guardar");
  return h("li", { class: "solicitud-admin", "data-estado": s.estado },
    h("div", { class: "solicitud-cabeza" },
      h("strong", {}, TIPOS[s.tipo] ?? s.tipo, s.urgente ? h("span", { class: "urgente" }, "Urgente") : null),
      h("time", { datetime: s.creada_en }, haceCuanto(s.creada_en))),
    h("p", {}, s.texto),
    h("form", { onsubmit: async (e) => {
      e.preventDefault();
      guardar.disabled = true;
      await alGuardar(s.id, estado, respuesta.value);
      guardar.disabled = false;
    } }, respuesta, h("div", { class: "solicitud-acciones" }, h("div", { class: "segmentos", role: "group", "aria-label": "Estado" }, botones), guardar)),
  );
}

function resena(r, alPublicar) {
  if (!r) return h("p", { class: "nada" }, "Cuando el proyecto esté terminado, el cliente verá en su portal un formulario para dejar su reseña.");
  return h("div", { class: "resena-admin" },
    h("span", { class: "estrellas-admin", role: "img", "aria-label": `${r.estrellas} de 5 estrellas` }, "★".repeat(r.estrellas), h("i", {}, "★".repeat(5 - r.estrellas))),
    h("blockquote", {}, `«${r.texto}»`),
    h("small", {}, `${r.autor}${r.negocio ? ` · ${r.negocio}` : ""} · ${haceCuanto(r.creada_en)}`),
    r.permite_publicar
      ? h("label", { class: "interruptor" },
          h("input", { type: "checkbox", role: "switch", checked: r.publicada, onchange: (e) => alPublicar(e.target.checked) }),
          h("span", {}, "Mostrarla en el sitio"))
      : h("p", { class: "nada" }, "El cliente pidió no publicarla."),
  );
}

/** Dibuja los dos bloques en `contenedor` y los mantiene al día. */
export async function montarPostventa(contenedor, proyectoId, alCambiarSoporte) {
  montar(contenedor, h("div", { class: "esqueleto", style: { height: "120px" } }));
  let datos;
  try {
    datos = await api.proyecto(proyectoId);
  } catch (e) {
    montar(contenedor);
    return avisar(e.message, { error: true });
  }

  async function guardarSolicitud(id, estado, respuesta) {
    try {
      const { solicitud: s } = await api.responderSolicitud(id, { estado, respuesta });
      datos.solicitudes = datos.solicitudes.map((x) => (x.id === s.id ? s : x));
      pintar();
      alCambiarSoporte?.(datos.solicitudes.filter((x) => x.estado !== "resuelta").length);
      avisar(respuesta.trim() ? "Respuesta publicada en su portal ✓" : "Solicitud actualizada");
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  async function publicar(si) {
    try {
      await api.publicarResena(proyectoId, si);
      datos.resena.publicada = si;
      avisar(si ? "Reseña visible en el sitio ✓" : "Reseña oculta del sitio");
    } catch (e) {
      avisar(e.message, { error: true });
      pintar();
    }
  }

  function pintar() {
    const abiertas = datos.solicitudes.filter((s) => s.estado !== "resuelta").length;
    montar(contenedor,
      h("section", { class: "tarjeta" },
        h("div", { class: "tarjeta-titulo" }, h("h2", {}, "Soporte"), h("small", { class: "nada" }, abiertas ? `${abiertas} sin resolver` : "Todo resuelto")),
        datos.solicitudes.length
          ? h("ul", { class: "solicitudes-admin" }, datos.solicitudes.map((s) => solicitud(s, guardarSolicitud)))
          : h("p", { class: "nada" }, "Sin solicitudes. El cliente puede pedir ayuda desde su portal y te llega a Telegram."),
      ),
      h("section", { class: "tarjeta" }, h("h2", {}, "Reseña del cliente"), resena(datos.resena, publicar)),
    );
  }

  pintar();
}
