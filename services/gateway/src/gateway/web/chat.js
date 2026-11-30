// Chat del sitio: habla con /api/chat y muestra las respuestas con ritmo humano
// (indicador «escribiendo…» y una pausa proporcional al largo de cada mensaje).
(() => {
  const $ = (id) => document.getElementById(id);
  const chat = $("chat"), mensajes = $("mensajes"), opciones = $("opciones");
  const entrada = $("entrada"), escribiendo = $("escribiendo"), lanzador = $("lanzador");
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let sesionId = null;
  let iniciado = false;
  let ocupado = false;
  try { sesionId = sessionStorage.getItem("sesion_chat"); } catch (_) { /* almacenamiento bloqueado */ }

  const esperar = (ms) => new Promise((r) => setTimeout(r, reducido ? 0 : ms));
  const pausa = (texto) => Math.min(450 + texto.length * 18, 2200);

  function burbuja(texto, quien) {
    const div = document.createElement("div");
    div.className = `burbuja ${quien}`;
    div.textContent = texto; // textContent: nunca se interpreta HTML (evita XSS)
    mensajes.appendChild(div);
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  function mostrarEscribiendo(si) {
    escribiendo.hidden = !si;
    if (si) mensajes.scrollTop = mensajes.scrollHeight;
  }

  function pintarOpciones(lista) {
    opciones.replaceChildren();
    for (const texto of lista) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opcion";
      b.textContent = texto;
      b.addEventListener("click", () => enviar(texto));
      opciones.appendChild(b);
    }
  }

  async function enviar(texto) {
    if (ocupado) return;
    ocupado = true;
    if (texto) burbuja(texto, "cliente");
    pintarOpciones([]);
    await esperar(300);
    mostrarEscribiendo(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sesion_id: sesionId, texto }),
      });
      if (r.status === 429) throw new Error("Vas muy rápido, dame un momento 🙏");
      if (!r.ok) throw new Error("Se me cortó la conexión un momento. ¿Me lo repites?");
      const datos = await r.json();
      sesionId = datos.sesion_id;
      try { sessionStorage.setItem("sesion_chat", sesionId); } catch (_) { /* sin almacenamiento */ }
      for (const [i, m] of datos.mensajes.entries()) {
        if (i > 0) { mostrarEscribiendo(true); }
        await esperar(pausa(m));
        mostrarEscribiendo(false);
        burbuja(m, "agente");
      }
      pintarOpciones(datos.opciones);
    } catch (e) {
      mostrarEscribiendo(false);
      burbuja(e.message || "Sin conexión. Revisa tu internet e intenta de nuevo.", "agente");
    } finally {
      mostrarEscribiendo(false);
      ocupado = false;
      entrada.focus();
    }
  }

  function abrir() {
    chat.classList.add("abierto");
    lanzador.hidden = true;
    lanzador.setAttribute("aria-expanded", "true");
    entrada.focus();
    if (!iniciado) { iniciado = true; enviar(""); }
  }

  function cerrar() {
    chat.classList.remove("abierto");
    lanzador.hidden = false;
    lanzador.setAttribute("aria-expanded", "false");
    lanzador.focus();
  }

  lanzador.addEventListener("click", abrir);
  document.querySelectorAll("[data-abrir-chat]").forEach((b) => b.addEventListener("click", abrir));
  $("cerrar-chat").addEventListener("click", cerrar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.classList.contains("abierto")) cerrar(); });
  $("formulario").addEventListener("submit", (e) => {
    e.preventDefault();
    const texto = entrada.value.trim();
    if (!texto || ocupado) return;
    entrada.value = "";
    enviar(texto);
  });
})();
