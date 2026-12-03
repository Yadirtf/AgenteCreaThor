// Pestaña «Conversación»: lo que vio el cliente y, si tomas el control, tu propio chat con él.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, icono, montar } from "./dom.js";
import { dia, hora } from "./formato.js";

const REFRESCO_MS = 5000;
const CANALES = { web: "el chat del sitio", telegram: "Telegram", whatsapp: "WhatsApp" };

function globos(lineas) {
  const nodos = [];
  let diaAnterior = "";
  for (const linea of lineas) {
    const iso = new Date(linea.en).toISOString();
    const d = dia(iso);
    if (d !== diaAnterior) nodos.push(h("span", { class: "separador-dia" }, d));
    diaAnterior = d;
    nodos.push(h("div", { class: `globo ${linea.de}`, title: hora(iso) }, linea.texto));
  }
  return nodos;
}

export function seccionConversacion(f) {
  if (!f.conversacion.length) {
    return h("div", { class: "conversacion" }, h("p", { class: "nada" }, "No hay conversación guardada (se borran a los 30 días, y las anteriores al panel no se guardaban)."));
  }
  const id = f.lead.id;
  const hilo = h("div", { class: "conversacion", "aria-live": "polite" });
  const barra = h("div", { class: "control-chat" });
  const texto = h("textarea", { rows: "2", maxlength: "2000", placeholder: "Escríbele… (Enter envía, Mayús + Enter salta de línea)", "aria-label": "Tu mensaje" });
  const enviar = h("button", { type: "submit", class: "btn btn-oro", "aria-label": "Enviar" }, icono("enviar"), "Enviar");
  const form = h("form", { class: "redactor", onsubmit: mandar }, texto, enviar);
  let temporizador = null;

  const pintarHilo = () => {
    const alFinal = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 40;
    montar(hilo, globos(f.conversacion));
    if (alFinal) hilo.scrollTop = hilo.scrollHeight;
  };

  function pintarBarra() {
    const tuyo = Boolean(f.atendida);
    montar(barra,
      h("span", { class: `estado-chat${tuyo ? " tuyo" : ""}` }, tuyo ? "Tú respondes; la asesora está en pausa" : "La asesora responde sola"),
      h("button", { type: "button", class: `btn ${tuyo ? "btn-suave" : "btn-oscuro"}`, onclick: () => alternar(!tuyo) },
        tuyo ? "Devolver a la asesora" : "Tomar el control"),
    );
    form.hidden = !tuyo;
  }

  async function alternar(activo) {
    try {
      f.atendida = (await api.controlChat(id, activo)).atendida;
      pintarBarra();
      if (activo) texto.focus();
      avisar(activo ? `Listo: ahora le respondes tú por ${CANALES[f.lead.canal] ?? "su canal"}` : "La asesora vuelve a responder");
    } catch (e) {
      avisar(e.message, { error: true });
    }
  }

  async function mandar(e) {
    e.preventDefault();
    const valor = texto.value.trim();
    if (!valor) return texto.focus();
    enviar.disabled = true;
    try {
      f.conversacion.push(await api.responderChat(id, valor));
      texto.value = "";
      pintarHilo();
      hilo.scrollTop = hilo.scrollHeight;
    } catch (err) {
      avisar(err.message, { error: true, ms: 6000 });
    } finally {
      enviar.disabled = false;
      texto.focus();
    }
  }

  texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });

  // Mientras atiendes, la conversación se actualiza sola; se detiene al salir de la pestaña.
  async function refrescar() {
    if (!raiz.isConnected) return;
    if (f.atendida && !document.hidden) {
      try {
        const nueva = await api.ficha(id);
        if (nueva.conversacion.length !== f.conversacion.length) { f.conversacion = nueva.conversacion; pintarHilo(); }
        if (Boolean(nueva.atendida) !== Boolean(f.atendida)) { f.atendida = nueva.atendida; pintarBarra(); }
      } catch (_) { /* se reintenta */ }
    }
    temporizador = setTimeout(refrescar, REFRESCO_MS);
  }

  const raiz = h("div", { class: "chat-panel" }, barra, hilo, form);
  pintarBarra();
  pintarHilo();
  clearTimeout(temporizador);
  temporizador = setTimeout(refrescar, REFRESCO_MS);
  requestAnimationFrame(() => { hilo.scrollTop = hilo.scrollHeight; });
  return raiz;
}
