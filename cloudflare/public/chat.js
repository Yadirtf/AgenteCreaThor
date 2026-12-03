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
  let atendida = false; // true: responde el ingeniero en persona
  let ultimo = 0; // instante del último mensaje del ingeniero ya mostrado
  let consulta = null;
  try {
    sesionId = sessionStorage.getItem("sesion_chat");
    ultimo = Number(sessionStorage.getItem("chat_ultimo")) || 0;
  } catch (_) { /* almacenamiento bloqueado */ }

  // Textos de la interfaz según el idioma de la página (<html lang>).
  const ingles = document.documentElement.lang === "en";
  const T = ingles
    ? { cotizacion: "Quote", semanas: (n) => `COP · about ${n} weeks`, ver: "See details", pdf: "Download PDF", ingeniero: "Yadir, CreaThor's engineer, is with you now", asesora: "The assistant is back with you", rapido: "You're going a bit fast, give me a second 🙏", corte: "I lost the connection for a moment. Could you repeat that?", sinRed: "No connection. Check your internet and try again.", a: "to" }
    : { cotizacion: "Cotización", semanas: (n) => `COP · unas ${n} semanas`, ver: "Ver detalle", pdf: "Descargar PDF", ingeniero: "Ahora te atiende Yadir, el ingeniero de CreaThor", asesora: "Te atiende de nuevo la asesora", rapido: "Vas muy rápido, dame un momento 🙏", corte: "Se me cortó la conexión un momento. ¿Me lo repites?", sinRed: "Sin conexión. Revisa tu internet e intenta de nuevo.", a: "a" };

  const esperar = (ms) => new Promise((r) => setTimeout(r, reducido ? 0 : ms));
  const pausa = (texto) => Math.min(450 + texto.length * 18, 2200);

  // Solo se vuelven enlace las direcciones de confianza (este sitio y WhatsApp); el resto es texto.
  const ENLACE = /https:\/\/(?:wa\.me|api\.whatsapp\.com)\/\S+|https?:\/\/[^\s/]+\/\S*/g;
  const confiable = (url) => { try { const u = new URL(url); return u.origin === location.origin || ["wa.me", "api.whatsapp.com"].includes(u.hostname); } catch (_) { return false; } };

  function burbuja(texto, quien) {
    const div = document.createElement("div");
    div.className = `burbuja ${quien}`;
    // Nodos de texto y <a> creados a mano: nunca se interpreta HTML (evita XSS).
    let desde = 0;
    for (const m of texto.matchAll(ENLACE)) {
      if (!confiable(m[0])) continue;
      div.append(texto.slice(desde, m.index));
      const a = document.createElement("a");
      a.href = m[0];
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = new URL(m[0]).hostname === "wa.me" ? "WhatsApp ↗" : m[0].replace(/^https?:\/\//, "");
      div.append(a);
      desde = m.index + m[0].length;
    }
    div.append(texto.slice(desde));
    mensajes.appendChild(div);
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  const pesos = (n) => "$" + Math.trunc(n).toLocaleString("es-CO");

  /** Tarjeta con el enlace a la cotización y su PDF (solo URLs de este mismo sitio). */
  function tarjetaCotizacion(c) {
    const mismoSitio = (u) => { try { return new URL(u).origin === location.origin; } catch (_) { return false; } };
    if (!c || !mismoSitio(c.url) || !mismoSitio(c.pdf)) return;
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta-cotizacion";
    const titulo = document.createElement("span");
    titulo.className = "tc-titulo";
    titulo.textContent = `${T.cotizacion} ${c.id} · ${c.servicio}`;
    const rango = document.createElement("strong");
    rango.textContent = `${pesos(c.precio_min_cop)} ${T.a} ${pesos(c.precio_max_cop)}`;
    const tiempo = document.createElement("span");
    tiempo.className = "tc-tiempo";
    tiempo.textContent = T.semanas(c.semanas);
    const acciones = document.createElement("div");
    acciones.className = "tc-acciones";
    const ver = document.createElement("a");
    ver.href = c.url;
    ver.target = "_blank";
    ver.rel = "noopener";
    ver.textContent = T.ver;
    const pdf = document.createElement("a");
    pdf.href = c.pdf;
    pdf.setAttribute("download", "");
    pdf.textContent = T.pdf;
    acciones.append(ver, pdf);
    tarjeta.append(titulo, rango, tiempo, acciones);
    mensajes.appendChild(tarjeta);
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  /** Aviso discreto cuando el ingeniero toma (o devuelve) la conversación. */
  function cambiarAtencion(si) {
    if (si === atendida) return;
    atendida = si;
    const aviso = document.createElement("div");
    aviso.className = "aviso-humano";
    aviso.textContent = si ? T.ingeniero : T.asesora;
    mensajes.appendChild(aviso);
    mensajes.scrollTop = mensajes.scrollHeight;
    programarConsulta();
  }

  // Mientras el chat está abierto y visible, se pregunta si el ingeniero escribió:
  // cada 5 s si te está atendiendo, cada 20 s si no (por si toma el control).
  function programarConsulta() {
    clearTimeout(consulta);
    if (!sesionId || !chat.classList.contains("abierto") || document.hidden) return;
    consulta = setTimeout(consultar, atendida ? 5000 : 20000);
  }

  async function consultar() {
    try {
      const r = await fetch(`/api/chat/${encodeURIComponent(sesionId)}/nuevos?desde=${ultimo}`, { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        if (d.mensajes.length) cambiarAtencion(true);
        for (const m of d.mensajes) burbuja(m, "ingeniero");
        ultimo = d.ultimo || ultimo;
        try { sessionStorage.setItem("chat_ultimo", String(ultimo)); } catch (_) { /* sin almacenamiento */ }
        cambiarAtencion(Boolean(d.atendida));
      }
    } catch (_) { /* sin conexión: se reintenta en la próxima vuelta */ }
    programarConsulta();
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? clearTimeout(consulta) : consultar()));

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
        body: JSON.stringify({ sesion_id: sesionId, texto, ...(ingles ? { idioma: "en" } : {}) }),
      });
      if (r.status === 429) throw new Error(T.rapido);
      if (!r.ok) throw new Error(T.corte);
      const datos = await r.json();
      sesionId = datos.sesion_id;
      try { sessionStorage.setItem("sesion_chat", sesionId); } catch (_) { /* sin almacenamiento */ }
      for (const [i, m] of datos.mensajes.entries()) {
        if (i > 0) { mostrarEscribiendo(true); }
        await esperar(pausa(m));
        mostrarEscribiendo(false);
        burbuja(m, "agente");
      }
      if (datos.cotizacion) { await esperar(400); tarjetaCotizacion(datos.cotizacion); }
      pintarOpciones(datos.opciones);
      cambiarAtencion(Boolean(datos.atendida));
      programarConsulta();
    } catch (e) {
      mostrarEscribiendo(false);
      burbuja(e.message || T.sinRed, "agente");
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
    if (!iniciado) { iniciado = true; enviar(""); } else programarConsulta();
  }

  function cerrar() {
    chat.classList.remove("abierto");
    clearTimeout(consulta);
    lanzador.hidden = false;
    lanzador.setAttribute("aria-expanded", "false");
    lanzador.focus();
  }

  lanzador.addEventListener("click", abrir);
  document.querySelectorAll("[data-abrir-chat]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); abrir(); }));
  $("cerrar-chat").addEventListener("click", cerrar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.classList.contains("abierto")) cerrar(); });
  // /#chat abre el chat directamente (lo usan los enlaces de la cotización).
  if (location.hash === "#chat") abrir();

  $("formulario").addEventListener("submit", (e) => {
    e.preventDefault();
    const texto = entrada.value.trim();
    if (!texto || ocupado) return;
    entrada.value = "";
    enviar(texto);
  });
})();
