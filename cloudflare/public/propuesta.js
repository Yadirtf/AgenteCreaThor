// Propuesta: guardar en PDF (impresión del navegador) y responder (aceptar o rechazar).
(() => {
  document.querySelector("[data-imprimir]")?.addEventListener("click", () => window.print());

  async function responder(enlace, cuerpo) {
    const r = await fetch(`/p/${enlace}/responder`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.detail || "No pudimos registrar tu respuesta. Intenta de nuevo.");
    return d;
  }

  const aceptar = document.getElementById("aceptar");
  aceptar?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const error = aceptar.querySelector(".error");
    const boton = aceptar.querySelector("button[type=submit]");
    if (!aceptar.elements.conforme.checked) { error.textContent = "Marca la casilla para confirmar que aceptas."; return; }
    boton.disabled = true;
    error.textContent = "";
    try {
      const d = await responder(aceptar.dataset.enlace, { accion: "aceptar", conforme: true });
      location.assign(d.portal);
    } catch (err) {
      error.textContent = err.message;
      boton.disabled = false;
    }
  });

  const rechazar = document.getElementById("rechazar");
  rechazar?.addEventListener("submit", async (e) => {
    e.preventDefault();
    rechazar.querySelector("button").disabled = true;
    try {
      await responder(rechazar.dataset.enlace, { accion: "rechazar", motivo: rechazar.elements.motivo.value });
      location.reload();
    } catch (err) {
      rechazar.querySelector("button").disabled = false;
      rechazar.querySelector("button").textContent = err.message;
    }
  });
})();
