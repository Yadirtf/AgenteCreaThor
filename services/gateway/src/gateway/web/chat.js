// Widget de chat: habla con /api/chat y pinta mensajes y opciones (botones).
(() => {
  const $ = (id) => document.getElementById(id);
  const chat = $("chat"), mensajes = $("mensajes"), opciones = $("opciones");
  const entrada = $("entrada"), escribiendo = $("escribiendo"), lanzador = $("lanzador");
  let sesionId = null;
  let iniciado = false;
  try { sesionId = sessionStorage.getItem("sesion_chat"); } catch (_) { /* almacenamiento bloqueado */ }

  function burbuja(texto, quien) {
    const div = document.createElement("div");
    div.className = `burbuja ${quien}`;
    div.textContent = texto; // textContent: nunca se interpreta HTML (evita XSS)
    mensajes.appendChild(div);
    mensajes.scrollTop = mensajes.scrollHeight;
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
    if (texto) burbuja(texto, "cliente");
    pintarOpciones([]);
    escribiendo.textContent = "El asistente está escribiendo…";
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sesion_id: sesionId, texto }),
      });
      if (r.status === 429) throw new Error("Vas muy rápido, espera un momento 🙏");
      if (!r.ok) throw new Error("No pude responder. Intenta de nuevo en unos segundos.");
      const datos = await r.json();
      sesionId = datos.sesion_id;
      try { sessionStorage.setItem("sesion_chat", sesionId); } catch (_) { /* sin almacenamiento */ }
      for (const m of datos.mensajes) burbuja(m, "agente");
      pintarOpciones(datos.opciones);
    } catch (e) {
      burbuja(e.message || "Sin conexión. Revisa tu internet e intenta de nuevo.", "agente");
      pintarOpciones(["Empezar de nuevo"]);
    } finally {
      escribiendo.textContent = "";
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
  $("abrir-chat-heroe").addEventListener("click", abrir);
  $("cerrar-chat").addEventListener("click", cerrar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.classList.contains("abierto")) cerrar(); });
  $("formulario").addEventListener("submit", (e) => {
    e.preventDefault();
    const texto = entrada.value.trim();
    if (!texto) return;
    entrada.value = "";
    enviar(texto);
  });
})();
