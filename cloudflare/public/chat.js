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

  const pesos = (n) => "$" + Math.trunc(n).toLocaleString("es-CO");

  /** Tarjeta con el enlace a la cotización y su PDF (solo URLs de este mismo sitio). */
  function tarjetaCotizacion(c) {
    const mismoSitio = (u) => { try { return new URL(u).origin === location.origin; } catch (_) { return false; } };
    if (!c || !mismoSitio(c.url) || !mismoSitio(c.pdf)) return;
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta-cotizacion";
    const titulo = document.createElement("span");
    titulo.className = "tc-titulo";
    titulo.textContent = `Cotización ${c.id} · ${c.servicio}`;
    const rango = document.createElement("strong");
    rango.textContent = `${pesos(c.precio_min_cop)} a ${pesos(c.precio_max_cop)}`;
    const tiempo = document.createElement("span");
    tiempo.className = "tc-tiempo";
    tiempo.textContent = `COP · unas ${c.semanas} semanas`;
    const acciones = document.createElement("div");
    acciones.className = "tc-acciones";
    const ver = document.createElement("a");
    ver.href = c.url;
    ver.target = "_blank";
    ver.rel = "noopener";
    ver.textContent = "Ver detalle";
    const pdf = document.createElement("a");
    pdf.href = c.pdf;
    pdf.setAttribute("download", "");
    pdf.textContent = "Descargar PDF";
    acciones.append(ver, pdf);
    tarjeta.append(titulo, rango, tiempo, acciones);
    mensajes.appendChild(tarjeta);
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
      if (datos.cotizacion) { await esperar(400); tarjetaCotizacion(datos.cotizacion); }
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
