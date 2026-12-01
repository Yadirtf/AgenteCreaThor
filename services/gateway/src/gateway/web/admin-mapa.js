// Diagrama SVG de la arquitectura: dibuja nodos y conexiones y los colorea con el estado en vivo.
// Expone window.MapaCreaThor = { dibujar(vista, elegido, alElegir) , estadoDe(nodo, vista) }.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const ANCHO = 168, ALTO = 58;

  function el(nombre, atributos = {}, hijos = []) {
    const nodo = document.createElementNS(NS, nombre);
    for (const [k, v] of Object.entries(atributos)) nodo.setAttribute(k, v);
    for (const h of hijos) nodo.append(h);
    return nodo;
  }

  function texto(contenido, atributos) {
    const t = el("text", atributos);
    t.textContent = contenido;
    return t;
  }

  // ok | alerta | caido | neutro, más un texto corto para el nodo.
  function estadoDe(nodo, vista) {
    const sondas = Object.fromEntries(vista.estado.servicios.map((s) => [s.nombre, s.sano]));
    const docker = vista.docker.disponible ? vista.docker.servicios[nodo.id] : null;
    const replicas = docker ? docker.replicas : [];
    const corriendo = replicas.filter((r) => r.estado === "running");
    const arrancando = replicas.some((r) => r.salud === "starting" || r.estado === "restarting");
    const nReplicas = corriendo.length > 1 ? ` · ${corriendo.length} réplicas` : "";

    if (nodo.salud === "siempre") return { clase: "ok", texto: "en línea" + nReplicas };
    if (nodo.salud === "kafka") {
      return vista.estado.kafka.disponible ? { clase: "ok", texto: "broker en línea" } : { clase: "caido", texto: "sin respuesta" };
    }
    if (nodo.salud === "avisos") {
      const a = vista.estado.avisos || {};
      if (a.canal !== "telegram") return { clase: "neutro", texto: a.canal ? "sin configurar" : "desconocido" };
      return (a.diagnostico || "").startsWith("ok") ? { clase: "ok", texto: "listo" } : { clase: "caido", texto: "revisar token/chat" };
    }
    if (docker && replicas.length && !corriendo.length) return { clase: "caido", texto: "detenido" };
    if (arrancando) return { clase: "alerta", texto: "arrancando" + nReplicas };
    if (nodo.id in sondas) {
      return sondas[nodo.id] ? { clase: "ok", texto: "en línea" + nReplicas } : { clase: "caido", texto: "sin respuesta" };
    }
    if (docker) return corriendo.length ? { clase: "ok", texto: "en ejecución" + nReplicas } : { clase: "caido", texto: "detenido" };
    return { clase: "neutro", texto: "sin datos" };
  }

  // Curva suave entre los bordes de dos cajas.
  function trazo(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const horizontal = Math.abs(dx) * ALTO > Math.abs(dy) * ANCHO;
    const sx = horizontal ? a.x + Math.sign(dx) * ANCHO / 2 : a.x;
    const sy = horizontal ? a.y : a.y + Math.sign(dy) * ALTO / 2;
    const ex = horizontal ? b.x - Math.sign(dx) * ANCHO / 2 : b.x;
    const ey = horizontal ? b.y : b.y - Math.sign(dy) * ALTO / 2;
    const c1 = horizontal ? `${(sx + ex) / 2} ${sy}` : `${sx} ${(sy + ey) / 2}`;
    const c2 = horizontal ? `${(sx + ex) / 2} ${ey}` : `${ex} ${(sy + ey) / 2}`;
    return { d: `M ${sx} ${sy} C ${c1}, ${c2}, ${ex} ${ey}`, mx: (sx + ex) / 2, my: (sy + ey) / 2 };
  }

  function dibujar(svg, vista, elegido, alElegir) {
    const { nodos, conexiones, grupos_kafka: grupos } = vista.topologia;
    const porId = Object.fromEntries(nodos.map((n) => [n.id, n]));
    const estados = Object.fromEntries(nodos.map((n) => [n.id, estadoDe(n, vista)]));
    const lags = Object.fromEntries(((vista.estado.kafka || {}).grupos || []).map((g) => [g.grupo, g.lag_total]));

    const defs = el("defs", {}, [
      el("marker", { id: "flecha", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" },
        [el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#9aa7c4" })]),
    ]);
    const capaConexiones = el("g");
    const capaEtiquetas = el("g");
    for (const c of conexiones) {
      const { d, mx, my } = trazo(porId[c.de], porId[c.a]);
      const caida = estados[c.de].clase === "caido" || estados[c.a].clase === "caido";
      const camino = el("path", { d, class: `conexion c-${c.protocolo.toLowerCase()} ${caida ? "rota" : "activa"}`, "marker-end": "url(#flecha)" });
      camino.append(texto(`${c.de} → ${c.a} (${c.protocolo})`, {}));
      capaConexiones.append(camino);
      const grupo = c.de === "kafka" ? grupos[c.a] : null;
      if (grupo && grupo in lags) {
        capaEtiquetas.append(texto(`lag ${lags[grupo]}`, { x: mx, y: my - 8, "text-anchor": "middle", class: "etiqueta-lag" }));
      }
    }

    const capaNodos = el("g");
    for (const n of nodos) {
      const e = estados[n.id];
      const g = el("g", {
        class: `nodo estado-${e.clase} ${n.id === elegido ? "elegido" : ""}`,
        transform: `translate(${n.x - ANCHO / 2} ${n.y - ALTO / 2})`,
        "data-id": n.id, tabindex: "0", role: "button", "aria-label": `${n.nombre}: ${e.texto}`,
      });
      g.append(
        el("rect", { class: `caja ${n.tipo === "infra" ? "infra" : ""}`, width: ANCHO, height: ALTO, rx: n.tipo === "infra" ? 8 : 14 }),
        el("circle", { class: "punto", cx: 18, cy: 22, r: 6 }),
        texto(n.nombre, { x: 32, y: 27 }),
        texto(e.texto, { x: 32, y: 45, class: "sub" }),
      );
      g.addEventListener("click", () => alElegir(n.id));
      g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); alElegir(n.id); } });
      capaNodos.append(g);
    }
    svg.replaceChildren(defs, capaConexiones, capaNodos, capaEtiquetas);
    return estados;
  }

  window.MapaCreaThor = { dibujar, estadoDe };
})();
