// Página de la cotización: compartir con el menú nativo del celular o copiar el enlace.
(() => {
  const boton = document.querySelector("[data-compartir]");
  if (!boton) return;
  const etiqueta = boton.querySelector("span");
  const puedeCompartir = typeof navigator.share === "function";
  if (!puedeCompartir) etiqueta.textContent = "Copiar enlace";
  boton.hidden = false;

  function avisar(texto) {
    const aviso = document.createElement("div");
    aviso.className = "aviso-flotante";
    aviso.setAttribute("role", "status");
    aviso.textContent = texto;
    document.body.appendChild(aviso);
    requestAnimationFrame(() => aviso.classList.add("visible"));
    setTimeout(() => { aviso.classList.remove("visible"); setTimeout(() => aviso.remove(), 250); }, 2200);
  }

  boton.addEventListener("click", async () => {
    const url = location.href.split("#")[0];
    if (puedeCompartir) {
      try { await navigator.share({ title: boton.dataset.titulo, url }); } catch (_) { /* el usuario canceló */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      avisar("Enlace copiado ✓");
    } catch (_) {
      avisar("Copia el enlace desde la barra de direcciones");
    }
  });
})();
