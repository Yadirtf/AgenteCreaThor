// Panel administrativo: sesión, pestañas, mapa en vivo, clientes, citas y herramientas.
(() => {
  const $ = (id) => document.getElementById(id);
  const API = "/api/admin";
  const COP = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  const FECHA = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const HORA = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", second: "2-digit" });
  const ACCIONES = [["reiniciar", "Reiniciar"], ["detener", "Detener"], ["congelar", "Simular cuelgue"], ["iniciar", "Iniciar"]];

  let vistaActual = "mapa";
  let ultimaVista = null;
  let elegido = null;
  let leads = [];
  let temporizador = null;
  let reiniciosAutomaticos = null; // para avisar cuando la autocuración actúe
  let accionesEnCurso = 0; // mientras se confirma o ejecuta, el detalle no se repinta

  // ---------- Utilidades ----------
  async function api(ruta, opciones = {}) {
    const r = await fetch(API + ruta, {
      credentials: "same-origin",
      ...opciones,
      headers: { "Content-Type": "application/json", "X-CreaThor-Admin": "1", ...(opciones.headers || {}) },
    });
    if (r.status === 401 && ruta !== "/sesion") { mostrarIngreso(); throw new Error("Sesión vencida"); }
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof datos.detail === "string" ? datos.detail : `Error ${r.status}`);
    return datos;
  }

  function crear(etiqueta, props = {}, hijos = []) {
    const n = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(props)) {
      if (k === "texto") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const h of hijos) if (h != null) n.append(h);
    return n;
  }

  function avisar(mensaje, error = false) {
    const a = $("aviso");
    a.textContent = mensaje;
    a.className = `aviso${error ? " error" : ""}`;
    a.hidden = false;
    clearTimeout(avisar.t);
    avisar.t = setTimeout(() => { a.hidden = true; }, 4500);
  }

  // Botón de acción con confirmación en dos clics (sin diálogos del navegador).
  function botonConfirmable(etiqueta, clase, accion) {
    const b = crear("button", { class: `btn ${clase}`, texto: etiqueta });
    b.addEventListener("click", async () => {
      if (!b.classList.contains("confirmar")) {
        b.classList.add("confirmar");
        b.textContent = `¿${etiqueta}? Confirmar`;
        accionesEnCurso++;
        b.vence = setTimeout(() => { b.classList.remove("confirmar"); b.textContent = etiqueta; accionesEnCurso--; }, 4000);
        return;
      }
      clearTimeout(b.vence);
      b.disabled = true;
      b.textContent = "Ejecutando…";
      try { await accion(); } finally {
        accionesEnCurso--;
        b.disabled = false; b.classList.remove("confirmar"); b.textContent = etiqueta;
      }
    });
    return b;
  }

  // ---------- Sesión ----------
  function mostrarIngreso() {
    clearInterval(temporizador);
    $("app").hidden = true;
    $("ingreso").hidden = false;
    $("form-ingreso").clave.focus();
  }

  function mostrarApp(usuario) {
    $("usuario").textContent = usuario;
    $("ingreso").hidden = true;
    $("app").hidden = false;
    cambiarVista(vistaActual);
  }

  $("form-ingreso").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    $("error-ingreso").textContent = "";
    try {
      const r = await api("/sesion", { method: "POST", body: JSON.stringify({ usuario: f.usuario.value, clave: f.clave.value }) });
      f.clave.value = "";
      mostrarApp(r.usuario);
    } catch (e) {
      $("error-ingreso").textContent = e.message;
    }
  });

  $("salir").addEventListener("click", async () => {
    await api("/sesion", { method: "DELETE" }).catch(() => {});
    mostrarIngreso();
  });

  // ---------- Pestañas ----------
  function cambiarVista(nombre) {
    vistaActual = nombre;
    for (const b of document.querySelectorAll(".pestanas button")) b.setAttribute("aria-selected", String(b.dataset.vista === nombre));
    for (const s of document.querySelectorAll(".vista")) s.hidden = s.id !== `vista-${nombre}`;
    clearInterval(temporizador);
    if (nombre === "mapa") { refrescarMapa(); temporizador = setInterval(refrescarMapa, 3000); }
    if (nombre === "clientes") cargarLeads();
    if (nombre === "citas") cargarCitas();
    if (nombre === "herramientas") { pintarEnlaces(); cargarBitacora(); }
  }
  for (const b of document.querySelectorAll(".pestanas button")) b.addEventListener("click", () => cambiarVista(b.dataset.vista));
  for (const b of document.querySelectorAll("[data-recargar]")) b.addEventListener("click", () => cambiarVista(b.dataset.recargar));

  // ---------- Mapa en vivo ----------
  async function refrescarMapa() {
    try {
      ultimaVista = await api("/vista");
    } catch (e) {
      $("actualizado").textContent = `Sin conexión con el gateway: ${e.message}`;
      return;
    }
    const enfocado = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
    const estados = window.MapaCreaThor.dibujar($("mapa"), ultimaVista, elegido, (id) => { elegido = id; pintarMapaYDetalle(); });
    if (enfocado) { const n = $("mapa").querySelector(`[data-id="${enfocado}"]`); if (n) n.focus(); }
    pintarKpis(estados);
    if (elegido && accionesEnCurso === 0) pintarDetalle(estados[elegido]);
    $("actualizado").textContent = `Actualizado ${HORA.format(new Date())} · se refresca cada 3 s`;
  }

  function pintarMapaYDetalle() {
    if (!ultimaVista) return;
    const estados = window.MapaCreaThor.dibujar($("mapa"), ultimaVista, elegido, (id) => { elegido = id; pintarMapaYDetalle(); });
    pintarDetalle(estados[elegido]);
  }

  function pintarKpis(estados) {
    const nodos = ultimaVista.topologia.nodos.filter((n) => n.tipo !== "externo");
    const sanos = nodos.filter((n) => estados[n.id].clase === "ok").length;
    const docker = ultimaVista.docker;
    const replicas = docker.disponible
      ? Object.values(docker.servicios).reduce((t, s) => t + s.replicas.filter((r) => r.estado === "running").length, 0)
      : "—";
    const kafka = ultimaVista.estado.kafka;
    const lag = kafka.disponible ? kafka.grupos.reduce((t, g) => t + g.lag_total, 0) : "—";
    const chat = ultimaVista.estado.chat === "llm" ? "LLM" : "Guiado";
    const curacion = docker.autocuracion || { activa: false, reinicios: 0 };
    if (reiniciosAutomaticos !== null && curacion.reinicios > reiniciosAutomaticos) {
      avisar("Autocuración: el operador reinició un servicio que no respondía. Mira la bitácora.");
    }
    reiniciosAutomaticos = curacion.reinicios;
    const kpi = (titulo, valor, malo) => crear("div", { class: `kpi${malo ? " malo" : ""}` }, [crear("span", { texto: titulo }), crear("strong", { texto: String(valor) })]);
    $("kpis").replaceChildren(
      kpi("Componentes en línea", `${sanos}/${nodos.length}`, sanos < nodos.length),
      kpi("Contenedores en ejecución", replicas, !docker.disponible),
      kpi("Lag total de Kafka", lag, lag === "—" || lag > 50),
      kpi("Autocuraciones", curacion.activa ? curacion.reinicios : "apagada", !curacion.activa),
      kpi("Modo del chat", chat, false),
    );
  }

  function pintarDetalle(estado) {
    const nodo = ultimaVista.topologia.nodos.find((n) => n.id === elegido);
    if (!nodo) return;
    const caja = $("detalle");
    const docker = ultimaVista.docker.disponible ? ultimaVista.docker.servicios[nodo.id] : null;
    const partes = [
      crear("h3", {}, [crear("span", { texto: nodo.nombre }), crear("span", { class: `chip ${estado.clase}`, texto: estado.texto })]),
      crear("p", { class: "sutil", texto: nodo.descripcion }),
    ];
    if (nodo.id === "kafka" && ultimaVista.estado.kafka.disponible) {
      partes.push(crear("ul", { class: "replicas" }, ultimaVista.estado.kafka.grupos.map((g) =>
        crear("li", {}, [crear("code", { texto: g.grupo }), ` · lag ${g.lag_total} · `, g.particiones.map((p) => `p${p.particion}:${p.lag}`).join("  ")]))));
    }
    if (nodo.id === "telegram") {
      const a = ultimaVista.estado.avisos || {};
      partes.push(crear("p", { texto: `${a.canal || "?"} · ${a.diagnostico || "notificaciones no responde"}` }));
      partes.push(crear("button", { class: "btn btn-oro", texto: "Enviar mensaje de prueba", onclick: () => cambiarVista("herramientas") }));
    }
    if (docker) {
      partes.push(crear("ul", { class: "replicas" }, docker.replicas.map((r) =>
        crear("li", {}, [crear("code", { texto: r.nombre }), crear("br"), `${r.estado} · ${r.detalle}`]))));
      if (docker.gestionable) {
        const enMarcha = docker.replicas.some((r) => r.estado === "running");
        const posibles = ACCIONES.filter(([a]) => (a === "iniciar") !== enMarcha);
        partes.push(crear("div", { class: "acciones" }, posibles.map(([accion, etiqueta]) =>
          botonConfirmable(etiqueta, accion === "iniciar" ? "btn-borde" : "btn-peligro", () => ejecutar(nodo.id, accion, etiqueta)))));
        partes.push(crear("p", { class: "sutil nota", texto: "«Simular cuelgue» congela el proceso sin matarlo: en ~1 minuto el healthcheck lo marca unhealthy y la autocuración lo reinicia sola." }));
      }
      if (docker.max_replicas) partes.push(controlEscala(nodo.id, docker));
      if (!docker.gestionable) partes.push(crear("p", { class: "sutil", texto: "Por seguridad, este componente no se gestiona desde el panel." }));
    } else if (!["clientes", "telegram"].includes(nodo.id)) {
      partes.push(crear("p", { class: "sutil", texto: ultimaVista.docker.disponible ? "Sin contenedor en este proyecto." : `Acciones de Docker no disponibles: ${ultimaVista.docker.motivo}` }));
    }
    caja.replaceChildren(...partes);
  }

  function controlEscala(servicio, docker) {
    const actuales = docker.replicas.length;
    const cambiar = async (n) => {
      try {
        await api(`/servicios/${servicio}/replicas`, { method: "PUT", body: JSON.stringify({ replicas: n }) });
        avisar(`${servicio}: ${n} réplica(s). Kafka reparte las particiones entre ellas.`);
        refrescarMapa();
      } catch (e) { avisar(e.message, true); }
    };
    const menos = crear("button", { class: "btn btn-borde", texto: "−", "aria-label": "Quitar réplica", onclick: () => cambiar(actuales - 1) });
    const mas = crear("button", { class: "btn btn-borde", texto: "+", "aria-label": "Agregar réplica", onclick: () => cambiar(actuales + 1) });
    menos.disabled = actuales <= 1;
    mas.disabled = actuales >= docker.max_replicas;
    return crear("div", { class: "escala" }, [crear("span", { class: "sutil", texto: "Réplicas" }), menos, crear("strong", { texto: String(actuales) }), mas,
      crear("small", { class: "sutil", texto: `máx. ${docker.max_replicas} (particiones)` })]);
  }

  async function ejecutar(servicio, accion, etiqueta) {
    try {
      const r = await api(`/servicios/${servicio}/${accion}`, { method: "POST" });
      avisar(`${etiqueta}: ${r.contenedores.join(", ")}`);
    } catch (e) { avisar(e.message, true); }
    refrescarMapa();
  }

  // ---------- Clientes y cotizaciones ----------
  function filaVacia(columnas, mensaje) {
    return crear("tr", {}, [crear("td", { class: "vacio", colspan: String(columnas), texto: mensaje })]);
  }

  async function cargarLeads() {
    try { leads = await api("/leads"); } catch (e) { $("tabla-leads").replaceChildren(filaVacia(5, e.message)); return; }
    pintarLeads();
  }

  function pintarLeads() {
    const q = $("filtro-leads").value.trim().toLowerCase();
    const visibles = leads.filter((l) => !q || JSON.stringify([l.nombre, l.negocio, l.necesidad, (l.ultima_cotizacion || {}).servicio_nombre]).toLowerCase().includes(q));
    if (!visibles.length) { $("tabla-leads").replaceChildren(filaVacia(5, leads.length ? "Sin coincidencias." : "Aún no hay clientes registrados.")); return; }
    $("tabla-leads").replaceChildren(...visibles.map((l) => {
      const c = l.ultima_cotizacion || {};
      const cotizacion = c.precio_min_cop
        ? [crear("span", { class: "precio", texto: `${COP.format(c.precio_min_cop)} – ${COP.format(c.precio_max_cop)}` }), crear("small", { texto: `${c.servicio_nombre || c.servicio || ""} · ${c.semanas || "?"} semanas` })]
        : [crear("small", { texto: "Sin cotización" })];
      return crear("tr", {}, [
        crear("td", {}, [crear("strong", { texto: l.nombre }), crear("small", { texto: `${l.canal}${l.telefono ? " · " + l.telefono : ""}` })]),
        crear("td", {}, [l.negocio || "—", crear("small", { texto: l.necesidad || "" })]),
        crear("td", {}, [crear("span", { class: `etiqueta ${l.prioridad}`, texto: `${l.puntaje} pts · ${l.prioridad}` }), crear("small", { texto: l.calificado ? "calificado" : "por calificar" })]),
        crear("td", {}, [crear("span", { class: "etiqueta", texto: l.etapa.replace("_", " ") })]),
        crear("td", {}, cotizacion),
      ]);
    }));
  }
  $("filtro-leads").addEventListener("input", pintarLeads);

  // ---------- Citas ----------
  async function cargarCitas() {
    let citas;
    try {
      [citas, leads] = await Promise.all([api("/citas"), api("/leads").catch(() => leads)]);
    } catch (e) { $("tabla-citas").replaceChildren(filaVacia(5, e.message)); return; }
    const nombres = Object.fromEntries(leads.map((l) => [l.id, l.nombre]));
    if (!citas.length) { $("tabla-citas").replaceChildren(filaVacia(5, "No hay citas desde hoy.")); return; }
    $("tabla-citas").replaceChildren(...citas.map((c) => crear("tr", {}, [
      crear("td", { texto: FECHA.format(new Date(c.inicio)) }),
      crear("td", {}, [nombres[c.lead_id] || c.lead_id, crear("small", { texto: c.notas || "" })]),
      crear("td", { texto: c.modalidad.replaceAll("_", " ") }),
      crear("td", {}, [crear("span", { class: `etiqueta ${c.estado}`, texto: c.estado })]),
      crear("td", {}, [c.estado === "agendada" ? botonConfirmable("Cancelar", "btn-peligro", async () => {
        try { await api(`/citas/${encodeURIComponent(c.id)}`, { method: "DELETE" }); avisar("Cita cancelada. Se avisó por Kafka."); cargarCitas(); }
        catch (e) { avisar(e.message, true); }
      }) : null]),
    ])));
  }

  // ---------- Herramientas ----------
  $("probar-telegram").addEventListener("click", async (ev) => {
    const b = ev.currentTarget, salida = $("salida-telegram");
    b.disabled = true;
    salida.hidden = false;
    salida.textContent = "Enviando…";
    try {
      const r = await api("/telegram/prueba", { method: "POST" });
      salida.textContent = r.lineas.join("\n");
    } catch (e) { salida.textContent = e.message; }
    b.disabled = false;
    cargarBitacora();
  });

  function pintarEnlaces() {
    const host = location.hostname;
    const enlaces = [
      ["Kafka UI (temas y consumidores)", `http://${host}:8090`],
      ["WhatsApp: QR de vinculación", `http://${host}:8091`],
      ["Sitio y chat de ventas", "./"],
      ["Panel de estado público", "panel.html"],
    ];
    $("enlaces").replaceChildren(...enlaces.map(([t, u]) => crear("li", {}, [crear("a", { href: u, target: "_blank", rel: "noopener", texto: t })])));
  }

  async function cargarBitacora() {
    let filas;
    try { filas = await api("/bitacora"); } catch (e) { return; }
    if (!filas.length) { $("tabla-bitacora").replaceChildren(filaVacia(4, "Todavía no hay acciones en esta sesión del gateway.")); return; }
    $("tabla-bitacora").replaceChildren(...filas.map((f) => crear("tr", {}, [
      crear("td", { texto: HORA.format(new Date(f.fecha)) }),
      crear("td", { texto: f.usuario }),
      crear("td", { texto: f.accion }),
      crear("td", {}, [crear("span", { class: `etiqueta ${f.exito ? "" : "cancelada"}`, texto: f.exito ? "ok" : f.resultado })]),
    ])));
  }

  // ---------- Arranque ----------
  api("/sesion").then((r) => mostrarApp(r.usuario)).catch(() => mostrarIngreso());
})();
