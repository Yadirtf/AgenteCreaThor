// Editores de la agenda: horario semanal (se guarda solo) y bloqueos de días.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { fechaCorta } from "./formato.js";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const HORAS = Array.from({ length: 14 }, (_, i) => i + 7); // 7 a. m. a 8 p. m.
const ESPERA_GUARDADO_MS = 700;
// Un solo «soltar» global para el arrastre (no se acumulan oyentes al recargar la agenda).
let arrastrando = null; // valor que se pinta al arrastrar: true (activar) o false (quitar)
window.addEventListener("pointerup", () => { arrastrando = null; });

const etiquetaHora = (h24) => `${h24 % 12 || 12}${h24 < 12 ? "a" : "p"}`;

export function editorHorario(inicial) {
  const horario = Object.fromEntries(DIAS.map((_, d) => [d, new Set(inicial[d] ?? [])]));
  const estado = h("span", { class: "guardado", "aria-live": "polite" });
  let temporizador;
  const resumen = h("p", { class: "ayuda" });

  const celdas = [];
  const rejilla = h("div", { class: "horario", role: "grid", "aria-label": "Horario semanal" },
    h("span"), HORAS.map((x) => h("span", { class: "horario-hora" }, etiquetaHora(x))),
    DIAS.map((nombre, d) => [
      h("span", { class: "horario-dia" }, nombre),
      HORAS.map((x) => {
        const celda = h("button", { type: "button", class: "celda", "aria-pressed": String(horario[d].has(x)), "aria-label": `${nombre} ${etiquetaHora(x)}` });
        celda.addEventListener("pointerdown", (e) => { e.preventDefault(); arrastrando = !horario[d].has(x); pintar(d, x); });
        celda.addEventListener("pointerenter", () => arrastrando !== null && pintar(d, x));
        celda.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); arrastrando = !horario[d].has(x); pintar(d, x); arrastrando = null; } });
        celdas.push([d, x, celda]);
        return celda;
      }),
    ]),
  );

  function pintar(d, x) {
    if (arrastrando) horario[d].add(x);
    else horario[d].delete(x);
    for (const [dd, xx, c] of celdas) if (dd === d && xx === x) c.setAttribute("aria-pressed", String(horario[d].has(x)));
    contar();
    programarGuardado();
  }

  function programarGuardado() {
    estado.textContent = "Guardando…";
    clearTimeout(temporizador);
    temporizador = setTimeout(async () => {
      try {
        await api.guardarHorario(Object.fromEntries(Object.entries(horario).map(([d, s]) => [d, [...s].sort((a, b) => a - b)])));
        estado.textContent = "Guardado ✓";
      } catch (e) {
        estado.textContent = "";
        avisar(e.message, { error: true });
      }
    }, ESPERA_GUARDADO_MS);
  }

  const contar = () => {
    const n = Object.values(horario).reduce((t, s) => t + s.size, 0);
    resumen.textContent = n ? `${n} espacios por semana.` : "Sin horas marcadas: la asesora no ofrecerá reuniones.";
  };
  contar();
  return h("section", { class: "tarjeta" },
    h("div", { class: "tarjeta-titulo" }, h("h2", {}, "Tu horario semanal"), estado),
    h("p", { class: "ayuda" }, "Toca o arrastra para marcar las horas en que la asesora puede ofrecer reuniones de una hora. Se guarda solo."),
    h("div", { class: "horario-envoltura" }, rejilla),
    resumen,
  );
}

export function editorBloqueos(bloqueos, alCambiar) {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const desde = h("input", { type: "date", min: hoy, value: hoy, required: true, "aria-label": "Desde" });
  const hasta = h("input", { type: "date", min: hoy, value: hoy, required: true, "aria-label": "Hasta" });
  const motivo = h("input", { type: "text", maxlength: "120", placeholder: "Motivo (opcional): viaje, festivo…", "aria-label": "Motivo" });
  desde.addEventListener("change", () => { hasta.min = desde.value; if (hasta.value < desde.value) hasta.value = desde.value; });

  const lista = h("div", { class: "bloqueos" });
  montar(lista, bloqueos.length
    ? bloqueos.map((b) => h("div", { class: "bloqueo" },
        h("span", {}, h("strong", {}, rango(b)), b.motivo && h("small", {}, b.motivo)),
        h("button", { type: "button", class: "btn btn-suave btn-icono", "aria-label": "Quitar bloqueo", title: "Quitar bloqueo", onclick: () => quitar(b) }, icono("basura")),
      ))
    : h("p", { class: "nada" }, "No hay días bloqueados."));

  async function quitar(b) {
    try {
      await api.quitarBloqueo(b.id);
      avisar("Bloqueo quitado");
      alCambiar();
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  return h("section", { class: "tarjeta" },
    h("h2", {}, "Días sin reuniones"),
    h("form", { class: "bloqueo-form", onsubmit: async (e) => {
      e.preventDefault();
      try {
        await api.bloquear({ desde: desde.value, hasta: hasta.value, motivo: motivo.value });
        avisar("Días bloqueados: la asesora no los ofrecerá");
        alCambiar();
      } catch (err) {
        avisar(err.message, { error: true });
      }
    } }, desde, hasta, motivo, h("button", { type: "submit", class: "btn btn-oro" }, "Bloquear")),
    lista,
  );
}

function rango(b) {
  const fin = new Date(new Date(b.hasta).getTime() - 1);
  const a = fechaCorta(b.desde);
  const z = fechaCorta(fin.toISOString());
  return a === z ? a : `${a} – ${z}`;
}
