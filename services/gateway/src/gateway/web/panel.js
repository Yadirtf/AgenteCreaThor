// Panel de estado: consulta /api/estado y pinta verde/rojo por servicio y el lag de Kafka.
(() => {
  const servicios = document.getElementById("servicios");
  const kafka = document.getElementById("kafka");
  const actualizado = document.getElementById("actualizado");

  function tarjeta(nombre, sano) {
    const art = document.createElement("article");
    art.className = "tarjeta servicio";
    const punto = document.createElement("span");
    punto.className = `punto ${sano ? "sano" : "caido"}`;
    punto.setAttribute("aria-hidden", "true");
    const texto = document.createElement("span");
    texto.textContent = `${nombre} · ${sano ? "en línea" : "caído"}`;
    art.append(punto, texto);
    return art;
  }

  function fila(celdas) {
    const tr = document.createElement("tr");
    for (const c of celdas) {
      const td = document.createElement("td");
      td.textContent = c;
      tr.appendChild(td);
    }
    return tr;
  }

  async function refrescar() {
    try {
      const r = await fetch("/api/estado");
      const datos = await r.json();
      servicios.replaceChildren(...datos.servicios.map((s) => tarjeta(s.nombre, s.sano)));
      if (datos.kafka.disponible) {
        kafka.replaceChildren(...datos.kafka.grupos.map((g) =>
          fila([g.grupo, String(g.lag_total), g.particiones.map((p) => `p${p.particion}: ${p.lag}`).join("  ")])));
      } else {
        kafka.replaceChildren(fila(["Kafka no disponible", "-", "-"]));
      }
      document.getElementById("modo-chat").textContent = datos.chat === "llm"
        ? "Conversación natural con LLM (OpenRouter)"
        : "Modo guiado por reglas (sin OPENROUTER_API_KEY)";
      const a = datos.avisos || {};
      document.getElementById("avisos").textContent = a.canal
        ? `${a.canal} · ${a.diagnostico || ""}`
        : "notificaciones no responde";
      actualizado.textContent = `Actualizado: ${new Date().toLocaleTimeString("es-CO")}`;
    } catch (_) {
      actualizado.textContent = "El gateway no responde.";
    }
  }

  refrescar();
  setInterval(refrescar, 2000);
})();
