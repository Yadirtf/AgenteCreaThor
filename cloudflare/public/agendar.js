// Agendar sin chat: día → hora → modalidad → datos (si no viene de una cotización) → listo.
(() => {
  const $ = (id) => document.getElementById(id);
  const form = $("agendar");
  const params = new URLSearchParams(location.search);
  const cotizacion = /^[0-9a-f]{32}$/.test(params.get("c") ?? "") ? params.get("c") : "";
  const zona = "America/Bogota";
  const fmt = (opciones) => new Intl.DateTimeFormat("es-CO", { timeZone: zona, ...opciones });
  const fDiaSemana = fmt({ weekday: "short" });
  const fNumero = fmt({ day: "numeric" });
  const fMes = fmt({ month: "short" });
  const fHora = fmt({ hour: "numeric", minute: "2-digit" });
  const fLarga = fmt({ weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const claveDia = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });

  let porDia = new Map();
  let diaElegido = null;
  let inicioElegido = null;
  let enviando = false;

  // Viniendo de una cotización ya sabemos quién es: el paso de datos sobra.
  if (cotizacion) $("paso-datos").remove();
  const pasoDatos = $("paso-datos");

  function boton(clase, contenido, alElegir) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = clase;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", "false");
    b.append(...contenido);
    b.addEventListener("click", () => alElegir(b));
    return b;
  }
  const el = (etiqueta, texto) => Object.assign(document.createElement(etiqueta), { textContent: texto });
  const marcar = (contenedor, b) => contenedor.querySelectorAll("[role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));

  function pintarDias() {
    const dias = $("dias");
    dias.replaceChildren();
    if (!porDia.size) {
      dias.append(el("p", "No hay espacios libres en los próximos días. Escríbenos por WhatsApp y buscamos un horario."));
      dias.firstChild.className = "vacio-agenda";
      return;
    }
    for (const [clave, espacios] of porDia) {
      const fecha = new Date(espacios[0].inicio);
      const b = boton("dia", [el("small", fDiaSemana.format(fecha).replace(".", "")), el("strong", fNumero.format(fecha)), el("span", `${espacios.length} libre${espacios.length > 1 ? "s" : ""}`)], (x) => {
        marcar(dias, x);
        diaElegido = clave;
        inicioElegido = null;
        pintarHoras();
        actualizar();
      });
      b.setAttribute("aria-label", `${fLarga.format(fecha).split(",")[0]} ${fNumero.format(fecha)} de ${fMes.format(fecha)}`);
      dias.append(b);
    }
    dias.querySelector(".dia")?.click();
  }

  function pintarHoras() {
    const horas = $("horas");
    horas.replaceChildren();
    for (const e of porDia.get(diaElegido) ?? []) {
      horas.append(boton("hora", [fHora.format(new Date(e.inicio))], (x) => {
        marcar(horas, x);
        inicioElegido = e.inicio;
        actualizar();
      }));
    }
    $("paso-hora").disabled = false;
  }

  function datosCompletos() {
    if (!pasoDatos) return true;
    const f = new FormData(form);
    return String(f.get("nombre") || "").trim() && String(f.get("telefono") || "").replace(/\D/g, "").length >= 7 && f.get("consentimiento");
  }

  function actualizar() {
    const listoHora = Boolean(inicioElegido);
    $("paso-modalidad").disabled = !listoHora;
    if (pasoDatos) pasoDatos.disabled = !listoHora;
    $("resumen").textContent = listoHora ? `📅 ${fLarga.format(new Date(inicioElegido))}` : "";
    $("confirmar").disabled = !(listoHora && datosCompletos()) || enviando;
  }
  form.addEventListener("input", actualizar);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("confirmar").disabled) return;
    enviando = true;
    actualizar();
    $("confirmar").textContent = "Agendando…";
    $("error").textContent = "";
    const f = new FormData(form);
    try {
      const r = await fetch("/api/agenda/reservar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inicio: inicioElegido,
          modalidad: f.get("modalidad"),
          cotizacion,
          nombre: f.get("nombre") ?? "",
          telefono: f.get("telefono") ?? "",
          consentimiento: Boolean(f.get("consentimiento")),
        }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) {
        $("error").textContent = datos.detail || "No pudimos agendar. Intenta de nuevo.";
        if (r.status === 409) await cargar(); // ese horario se ocupó: refresca
        return;
      }
      mostrarListo(datos.cita);
    } catch (_) {
      $("error").textContent = "Sin conexión. Revisa tu internet e intenta de nuevo.";
    } finally {
      enviando = false;
      $("confirmar").textContent = "Confirmar reunión";
      actualizar();
    }
  });

  const MODALIDAD = { videollamada: "por videollamada", presencial_villagarzon: "presencial en Villagarzón", presencial_mocoa: "presencial en Mocoa" };
  const utc = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  function mostrarListo(cita) {
    const inicio = new Date(cita.inicio);
    const fin = new Date(inicio.getTime() + 3600e3);
    const titulo = "Reunión con CreaThor";
    const detalle = `Reunión ${MODALIDAD[cita.modalidad] ?? ""} para conversar sobre tu proyecto. Referencia ${cita.id}.`;
    $("listo-texto").textContent = `${fLarga.format(inicio)} (hora de Colombia), ${MODALIDAD[cita.modalidad] ?? ""}.`;
    $("google").href = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: titulo, dates: `${utc(inicio)}/${utc(fin)}`, details: detalle })}`;
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CreaThor//Agenda//ES", "BEGIN:VEVENT", `UID:${cita.id}@creathor`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(inicio)}`, `DTEND:${utc(fin)}`, `SUMMARY:${titulo}`, `DESCRIPTION:${detalle}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    $("ics").href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    form.hidden = true;
    $("listo").hidden = false;
    $("listo").focus();
  }

  async function cargar() {
    try {
      const r = await fetch("/api/agenda/espacios");
      if (!r.ok) throw new Error();
      const { espacios } = await r.json();
      porDia = new Map();
      for (const e of espacios) {
        const clave = claveDia.format(new Date(e.inicio));
        if (!porDia.has(clave)) porDia.set(clave, []);
        porDia.get(clave).push(e);
      }
      pintarDias();
    } catch (_) {
      $("dias").replaceChildren(el("p", "No pudimos cargar la agenda. Recarga la página o escríbenos por WhatsApp."));
    }
  }

  cargar();
})();
