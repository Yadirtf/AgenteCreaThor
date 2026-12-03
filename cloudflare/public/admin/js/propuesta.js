// Pestaña «Propuesta» de la ficha: crearla desde la cotización, ajustarla, enviarla y seguirla.
import { api } from "./api.js";
import { avisar, confirmar, copiar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { fechaCorta, haceCuanto, numeroWhatsapp, pesos } from "./formato.js";
import { formularioPropuesta } from "./propuesta_formulario.js";

const ESTADOS = { borrador: "Borrador", enviada: "Enviada", aceptada: "Aceptada", rechazada: "Rechazada" };
const datosDe = (p) => ({ titulo: p.titulo, resumen: p.resumen, alcance: [...p.alcance], hitos: p.hitos.map((x) => ({ ...x })), valor_cop: p.valor_cop, validez_dias: p.validez_dias, condiciones: p.condiciones });

export function seccionPropuesta(f, eventos) {
  const raiz = h("div", { class: "propuesta-panel" }, h("div", { class: "esqueleto", style: { height: "200px" } }));
  let origen = location.origin;

  async function cargar(enfocar = null) {
    try {
      const r = await api.propuestas(f.lead.id);
      origen = r.origen;
      const actual = r.propuestas.find((p) => p.id === enfocar) ?? r.propuestas[0];
      actual ? editor(actual, r.propuestas.filter((p) => p !== actual)) : vacio(r.sugerida);
    } catch (e) {
      montar(raiz, h("p", { class: "nada" }, e.message));
    }
  }

  function vacio(sugerida) {
    montar(raiz, h("div", { class: "propuesta-vacia tarjeta" },
      h("h3", {}, "Convierte esta conversación en una propuesta formal"),
      h("p", {}, "Arranca con el alcance, el valor y los hitos sugeridos por su cotización. Lo ajustas, lo envías y el cliente la acepta con un clic."),
      h("button", { type: "button", class: "btn btn-oro", onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { cargar((await api.crearPropuesta(f.lead.id, sugerida)).id); } catch (err) { avisar(err.message, { error: true }); e.currentTarget.disabled = false; }
      } }, icono("mas"), "Crear propuesta"),
    ));
  }

  function editor(p, anteriores) {
    const datos = datosDe(p);
    let guardado = JSON.stringify(datos);
    const editable = p.estado === "borrador" || p.estado === "enviada";
    const estadoGuardar = h("span", { class: "guardado" });
    const guardar = h("button", { type: "button", class: "btn btn-suave", disabled: true, onclick: () => guardarCambios() }, "Guardar cambios");
    const alCambiar = () => { guardar.disabled = JSON.stringify(datos) === guardado; estadoGuardar.textContent = ""; };

    async function guardarCambios() {
      try {
        Object.assign(p, await api.guardarPropuesta(p.id, datos));
        guardado = JSON.stringify(datos);
        guardar.disabled = true;
        estadoGuardar.textContent = "Guardado ✓";
        return true;
      } catch (e) {
        avisar(e.message, { error: true, ms: 6000 });
        return false;
      }
    }

    async function enviar() {
      if (!guardar.disabled && !(await guardarCambios())) return;
      try {
        const r = await api.enviarPropuesta(p.id);
        eventos.alCambiar();
        await copiar(r.url, "Enlace copiado ✓ Ya puedes pegarlo al cliente");
        cargar(p.id);
      } catch (e) {
        avisar(e.message, { error: true });
      }
    }

    async function marcarAceptada() {
      const ok = await confirmar({ titulo: "¿El cliente aceptó la propuesta?", texto: "Se marca como ganada y se crea el proyecto con su portal.", boton: "Sí, crear proyecto" });
      if (!ok) return;
      try {
        const { proyecto } = await api.aceptarPropuesta(p.id);
        eventos.alCambiar();
        avisar("Proyecto creado ✓", { accion: "Abrir", alHacer: () => { location.hash = `#/proyectos/${encodeURIComponent(proyecto.id)}`; } });
        cargar(p.id);
      } catch (e) {
        avisar(e.message, { error: true });
      }
    }

    const url = `${origen}/p/${p.enlace}`;
    const numero = numeroWhatsapp(f.lead.telefono);
    const mensaje = `Hola ${f.lead.nombre.split(/\s+/)[0]}, te comparto la propuesta formal de ${p.titulo}: ${url}`;
    const seguimiento = [
      p.enviada_en && `enviada ${haceCuanto(p.enviada_en)}`,
      p.vista_en ? `👀 la abrió ${haceCuanto(p.vista_en)}` : p.estado === "enviada" ? "aún no la abre" : null,
      p.respondida_en && `respondió ${haceCuanto(p.respondida_en)}`,
    ].filter(Boolean).join(" · ");

    montar(raiz,
      h("div", { class: "propuesta-barra tarjeta" },
        h("div", {},
          h("span", { class: `estado-propuesta ${p.estado}` }, ESTADOS[p.estado]),
          h("strong", {}, `${p.id} · ${pesos(p.valor_cop)} · ${p.semanas} semanas`),
          h("small", {}, seguimiento || `creada ${fechaCorta(p.creada_en)}`),
        ),
        h("div", { class: "propuesta-acciones" },
          h("a", { class: "btn btn-suave", href: url, target: "_blank", rel: "noopener" }, icono("ojo"), p.estado === "borrador" ? "Vista previa" : "Ver"),
          p.estado !== "borrador" ? h("button", { type: "button", class: "btn btn-suave btn-icono", title: "Copiar enlace", "aria-label": "Copiar enlace", onclick: () => copiar(url, "Enlace copiado ✓") }, icono("copiar")) : null,
          p.estado !== "borrador" && numero ? h("a", { class: "btn btn-whatsapp", href: `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, target: "_blank", rel: "noopener" }, icono("whatsapp"), "Enviar por WhatsApp") : null,
          p.estado === "borrador" ? h("button", { type: "button", class: "btn btn-oro", onclick: enviar }, icono("enviar"), "Marcar como enviada y copiar enlace") : null,
          p.estado === "enviada" ? h("button", { type: "button", class: "btn btn-oscuro", onclick: marcarAceptada }, "Aceptó por otro medio") : null,
        ),
      ),
      formularioPropuesta(datos, { alCambiar, bloqueada: !editable }),
      editable ? h("div", { class: "propuesta-pie" }, estadoGuardar, guardar) : null,
      anteriores.length ? h("details", { class: "propuestas-anteriores" }, h("summary", {}, `Propuestas anteriores (${anteriores.length})`),
        anteriores.map((a) => h("button", { type: "button", class: "btn btn-suave", onclick: () => cargar(a.id) }, `${a.id} · ${ESTADOS[a.estado]} · ${pesos(a.valor_cop)}`))) : null,
      p.estado === "rechazada" || p.estado === "aceptada"
        ? h("button", { type: "button", class: "btn btn-suave nueva-propuesta", onclick: async () => cargar((await api.crearPropuesta(f.lead.id, datos)).id) }, icono("mas"), "Nueva versión")
        : null,
    );
  }

  cargar();
  return raiz;
}
