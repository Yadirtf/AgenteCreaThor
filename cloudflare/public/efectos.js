// Efectos de scroll de la portada (ver efectos.css).
// Aparición suave, titulares por palabras, héroe con profundidad, manifiesto fijado que se
// ilumina palabra por palabra, línea de proceso y llamado final que se acerca.
// Rendimiento: un solo requestAnimationFrame por fotograma, solo para lo que está cerca de la
// pantalla, primero se lee y luego se escribe, y solo se tocan transform/opacity.
// Con «reducir movimiento» (o un navegador sin IntersectionObserver) no hace nada.
(() => {
  const raiz = document.documentElement;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  if (quieto.matches || !("IntersectionObserver" in window)) return;

  const CABECERA = 68;
  const limitar = (x) => Math.min(1, Math.max(0, x));
  const todos = (sel) => [...document.querySelectorAll(sel)];
  const enPantalla = (el) => {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  };

  // Envuelve cada palabra en un <span> sin cambiar el texto: lectores de pantalla y buscadores leen lo mismo.
  function partir(el, crear) {
    const textos = [];
    const paseo = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (paseo.nextNode()) textos.push(paseo.currentNode);
    const piezas = [];
    for (const nodo of textos) {
      const trozo = document.createDocumentFragment();
      for (const parte of nodo.textContent.split(/(\s+)/)) {
        if (!parte) continue;
        if (/^\s+$/.test(parte)) { trozo.append(" "); continue; }
        const [externo, interno] = crear(parte);
        trozo.append(externo);
        piezas.push(interno);
      }
      nodo.replaceWith(trozo);
    }
    return piezas;
  }

  // ---------- 1. Aparición al entrar en pantalla ----------
  const revelar = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      revelar.unobserve(el);
      el.classList.add("visto");
      // Al terminar, se devuelve el control a los estilos normales (efectos al pasar el mouse, etc.).
      if (el.hasAttribute("data-rev")) setTimeout(() => { el.removeAttribute("data-rev"); el.classList.remove("visto"); }, 1500);
    }
  }, { rootMargin: "0px 0px -12% 0px" });

  const preparar = (el, tipo, i) => {
    if (enPantalla(el)) return; // lo que ya se ve al cargar no se oculta (sin parpadeos)
    el.dataset.rev = tipo;
    el.style.setProperty("--i", String(Math.min(i, 6)));
    revelar.observe(el);
  };
  const grupos = [
    [".seccion .antetitulo, .seccion .intro, .donde, .ver-portafolio", ""],
    [".franja-rejilla > div, .frases li, .garantias li", ""],
    [".servicio", "3d"],
  ];
  for (const [sel, tipo] of grupos) {
    for (const el of todos(sel)) preparar(el, tipo, [...el.parentElement.children].indexOf(el));
  }

  // ---------- 2. Titulares palabra por palabra ----------
  for (const h of todos(".seccion h2")) {
    if (enPantalla(h)) continue;
    let i = 0;
    partir(h, (palabra) => {
      const externo = document.createElement("span");
      const interno = document.createElement("span");
      externo.className = "palabra";
      interno.textContent = palabra;
      interno.style.setProperty("--i", String(i++));
      externo.append(interno);
      return [externo, interno];
    });
    revelar.observe(h);
  }

  // ---------- 3. Escenas ligadas al scroll ----------
  const escenas = new Map(); // elemento -> { progreso(rect, alto), pintar(p) }
  const activas = new Set();
  const conVariable = (el) => {
    let ultimo = -1;
    return (p) => {
      const v = Math.round(p * 1000) / 1000;
      if (v !== ultimo) { el.style.setProperty("--p", String(v)); ultimo = v; }
    };
  };
  const escena = (el, progreso, pintar = conVariable(el)) => el && escenas.set(el, { progreso, pintar });

  // Héroe: 0 arriba del todo, 1 cuando ya salió de la pantalla.
  escena(document.querySelector(".heroe"), (r) => (CABECERA - r.top) / r.height);

  // Manifiesto fijado: las palabras se encienden mientras la sección está pegada arriba.
  const manifiesto = document.querySelector(".manifiesto");
  const texto = manifiesto?.querySelector(".manifiesto-texto");
  if (manifiesto && texto) {
    const palabras = partir(texto, (palabra) => {
      const s = document.createElement("span");
      s.className = "mp";
      s.textContent = palabra;
      return [s, s];
    });
    const fijarVariable = conVariable(manifiesto);
    let encendidas = 0;
    escena(manifiesto, (r, alto) => (CABECERA - r.top) / (r.height - (alto - CABECERA)), (p) => {
      fijarVariable(p);
      const n = Math.round(limitar((p - .06) / .78) * palabras.length);
      for (let i = Math.min(n, encendidas); i < Math.max(n, encendidas); i++) palabras[i].classList.toggle("encendida", i < n);
      encendidas = n;
    });
  }

  // Proceso: la línea avanza desde que la lista entra hasta que su final pasa la mitad de la pantalla.
  const pasos = document.querySelector(".pasos");
  if (pasos) {
    const items = [...pasos.children];
    const fijarVariable = conVariable(pasos);
    escena(pasos, (r, alto) => (alto * .85 - r.top) / (alto * .35 + r.height), (p) => {
      fijarVariable(p);
      items.forEach((li, i) => li.classList.toggle("activo", p >= (i + .5) / items.length));
    });
  }

  // Llamado final: se acerca al entrar.
  escena(document.querySelector(".llamado-caja"), (r, alto) => (alto - r.top) / (alto * .55));

  // Barra de lectura arriba.
  const barra = document.createElement("div");
  barra.className = "barra-lectura";
  barra.setAttribute("aria-hidden", "true");
  document.body.append(barra);
  let ultimaBarra = -1;

  // Solo se calcula lo que está cerca de la pantalla.
  const vigia = new IntersectionObserver((entradas) => {
    for (const e of entradas) e.isIntersecting ? activas.add(e.target) : activas.delete(e.target);
    pedir();
  }, { rootMargin: "30% 0px" });
  for (const el of escenas.keys()) vigia.observe(el);

  let pendiente = false;
  let apagado = false;
  function cuadro() {
    pendiente = false;
    if (apagado) return;
    const alto = innerHeight;
    // Primero todas las lecturas...
    const medidas = [...activas].map((el) => [el, el.getBoundingClientRect()]);
    const maximo = raiz.scrollHeight - alto;
    // ...después todas las escrituras.
    for (const [el, r] of medidas) {
      const s = escenas.get(el);
      s.pintar(limitar(s.progreso(r, alto)));
    }
    const b = maximo > 0 ? Math.round((scrollY / maximo) * 1000) / 1000 : 0;
    if (b !== ultimaBarra) { barra.style.transform = `scaleX(${b})`; ultimaBarra = b; }
  }
  function pedir() {
    if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); }
  }

  raiz.classList.add("fx");
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir, { passive: true });
  pedir();

  // Si la persona activa «reducir movimiento» con la página abierta, todo queda quieto.
  quieto.addEventListener("change", (e) => {
    if (!e.matches) return;
    apagado = true;
    raiz.classList.remove("fx");
    barra.remove();
  });
})();
