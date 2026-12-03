// Sistema: qué está conectado, qué falla y qué hacer; tu panel de Telegram y el registro de privacidad.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { fechaCompleta, haceCuanto } from "./formato.js";

/** Estado → etiqueta visible (nunca solo color) y símbolo. */
export const ESTADOS = {
  ok: { texto: "Funciona", simbolo: "✓" },
  aviso: { texto: "Revisar", simbolo: "!" },
  apagado: { texto: "Apagado", simbolo: "–" },
  error: { texto: "Falla", simbolo: "×" },
};

/** Resumen de una lista de piezas para la píldora de Inicio. */
export function resumenSalud(piezas) {
  const fallas = piezas.filter((p) => p.estado === "error").length;
  const avisos = piezas.filter((p) => p.estado === "aviso").length;
  if (fallas) return { estado: "error", texto: fallas === 1 ? "1 falla por revisar" : `${fallas} fallas por revisar` };
  if (avisos) return { estado: "aviso", texto: avisos === 1 ? "1 aviso" : `${avisos} avisos` };
  return { estado: "ok", texto: "Todo en orden" };
}

const COMANDOS = [
  ["/hoy", "Cómo va el día: clientes nuevos, reuniones y pendientes."],
  ["/lead Ana", "La ficha de un cliente por nombre, teléfono o id."],
  ["/nota W-123 texto", "Guarda una nota en su ficha sin abrir el panel."],
  ["/citas", "Tus reuniones de las próximas dos semanas."],
  ["/leads", "Los últimos clientes que llegaron."],
];

const ACCIONES = { exportar_clientes: ["descargar", "Exportaste clientes"], borrar_cliente: ["basura", "Borraste un cliente"] };

export function crearSistema(contenedor) {
  const cuerpo = h("div", { class: "sistema" });
  const revisado = h("p", {}, "Revisando…");
  const boton = h("button", { type: "button", class: "btn btn-suave btn-chico", onclick: () => cargar() }, icono("pulso"), "Revisar de nuevo");
  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera con-control" }, h("div", {}, h("h1", {}, "Estado del sistema"), revisado), boton),
    cuerpo,
  ));

  async function cargar() {
    boton.disabled = true;
    if (!cuerpo.childElementCount) montar(cuerpo, h("div", { class: "piezas" }, Array.from({ length: 4 }, () => h("div", { class: "esqueleto", style: { height: "92px" } }))));
    try {
      pintar(await api.salud());
    } catch (e) {
      avisar(e.message, { error: true });
    } finally {
      boton.disabled = false;
    }
  }

  function pintar(s) {
    const r = resumenSalud(s.piezas);
    revisado.textContent = `${r.texto} · revisado ${haceCuanto(s.revisado)}`;
    montar(cuerpo,
      h("div", { class: "piezas" }, s.piezas.map(pieza)),
      h("div", { class: "cifras" },
        cifra("Clientes", s.datos.clientes), cifra("Conversaciones guardadas", s.datos.conversaciones),
        cifra("Seguimientos en espera", s.datos.seguimientos), cifra("Reuniones próximas", s.datos.citas)),
      h("div", { class: "tarjetas tarjetas-sistema" },
        h("section", { class: "tarjeta" },
          h("h2", {}, "Tu panel en Telegram"),
          h("p", { class: "ayuda" }, "Escríbele a tu bot desde tu chat. Una hora antes de cada reunión te llega la ficha del cliente, y los seguimientos traen un botón para escribirle de tu parte."),
          h("dl", { class: "comandos" }, COMANDOS.map(([c, d]) => [h("dt", {}, h("code", {}, c)), h("dd", {}, d)])),
        ),
        h("section", { class: "tarjeta" },
          h("h2", {}, "Registro de privacidad"),
          h("p", { class: "ayuda" }, "Cada exportación y cada borrado de datos queda anotado un año (Ley 1581)."),
          s.auditoria.length
            ? h("ul", { class: "registro" }, s.auditoria.map((a) => {
                const [ic, texto] = ACCIONES[a.accion] ?? ["ojo", a.accion];
                return h("li", {}, icono(ic), h("div", {}, h("strong", {}, texto), h("span", {}, a.detalle)), h("time", { datetime: a.en, title: fechaCompleta(a.en) }, haceCuanto(a.en)));
              }))
            : h("p", { class: "vacio-chico" }, "Nada por ahora."),
        ),
      ),
    );
  }

  const pieza = (p) =>
    h("article", { class: "pieza", "data-estado": p.estado },
      h("span", { class: "pieza-sello", "aria-hidden": "true" }, ESTADOS[p.estado].simbolo),
      h("div", {}, h("h2", {}, p.nombre), h("p", {}, p.detalle)),
      h("span", { class: "pieza-estado" }, ESTADOS[p.estado].texto),
    );

  const cifra = (etiqueta, n) => h("div", {}, h("strong", {}, Number(n).toLocaleString("es-CO")), h("span", {}, etiqueta));

  cargar();
  return { destruir() {} };
}
