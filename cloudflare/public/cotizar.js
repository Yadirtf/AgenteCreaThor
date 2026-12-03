// Cotizador rápido: cada respuesta recalcula el precio con el mismo motor de reglas del chat.
const $ = (id) => document.getElementById(id);
const pesos = (n) => "$" + Math.round(n).toLocaleString("es-CO");
const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Cada pregunta guarda un requisito que entiende el motor (ver src/dominio/cotizador.ts).
const PREGUNTAS = [
  { clave: "usuarios", titulo: "¿Cuántas personas lo usarán?", opciones: [["Menos de 100", "50"], ["100 a 499", "200"], ["500 o más", "800"]] },
  { clave: "pagos", titulo: "¿Cobrarás en línea?", ayuda: "Tarjeta, PSE o Nequi dentro de la app.", opciones: [["No", "no"], ["Sí", "si"]] },
  { clave: "integraciones", titulo: "¿Se conecta con otros sistemas?", ayuda: "Facturación electrónica, inventario, mapas…", opciones: [["Ninguno", "0"], ["1 o 2", "1"], ["3 o más", "3"]] },
  { clave: "sedes", titulo: "¿Cuántas sedes o sucursales?", opciones: [["Una", "1"], ["Dos o más", "2"]] },
  { clave: "urgencia", titulo: "¿Para cuándo lo necesitas?", opciones: [["Sin afán", "normal"], ["Es urgente", "alta"]] },
];
const EXTRAS = [
  ["diseno_personalizado", "Diseño visual a la medida", "Pantallas con tu marca, no plantillas."],
  ["mantenimiento", "Mantenimiento 3 meses", "Ajustes y soporte después de entregar."],
  ["idiomas", "Varios idiomas", "Español e inglés, por ejemplo.", "2"],
];

const estado = { servicio: "", requisitos: { usuarios: "50", pagos: "no", integraciones: "0", sedes: "1", urgencia: "normal" } };
let pedido = null;
let ultimo = null;

function boton(texto, marcado, alElegir, clase = "chip") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = clase;
  b.setAttribute("role", "radio");
  b.setAttribute("aria-checked", String(marcado));
  b.append(texto);
  b.addEventListener("click", () => {
    b.parentElement.querySelectorAll("[role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    alElegir();
  });
  return b;
}

function pintarServicios(servicios) {
  const caja = $("servicios");
  caja.replaceChildren(...servicios.map((s) => {
    const contenido = document.createDocumentFragment();
    const nombre = document.createElement("strong"); nombre.textContent = s.nombre;
    const desc = document.createElement("small"); desc.textContent = s.descripcion;
    const desde = document.createElement("em"); desde.textContent = `Desde ${pesos(s.precio_base_cop)}`;
    contenido.append(nombre, desc, desde);
    return boton(contenido, false, () => elegir(s.id), "servicio-opc");
  }));
  const pedido = new URLSearchParams(location.search).get("servicio");
  const inicial = servicios.find((s) => s.id === pedido);
  if (inicial) caja.children[servicios.indexOf(inicial)].click();
}

function pintarDetalles() {
  const preguntas = PREGUNTAS.map((p) => {
    const f = document.createElement("fieldset");
    f.className = "pregunta";
    const l = document.createElement("legend");
    l.textContent = p.titulo;
    if (p.ayuda) { const s = document.createElement("small"); s.textContent = p.ayuda; l.append(s); }
    const chips = document.createElement("div");
    chips.className = "chips";
    chips.setAttribute("role", "radiogroup");
    chips.setAttribute("aria-label", p.titulo);
    chips.append(...p.opciones.map(([t, v]) => boton(t, estado.requisitos[p.clave] === v, () => { estado.requisitos[p.clave] = v; calcular(); })));
    f.append(l, chips);
    return f;
  });
  const extras = document.createElement("fieldset");
  extras.className = "pregunta";
  const le = document.createElement("legend");
  le.textContent = "¿Algo más?";
  const lista = document.createElement("div");
  lista.className = "extras";
  lista.append(...EXTRAS.map(([clave, titulo, ayuda, valor = "si"]) => {
    const label = document.createElement("label");
    label.className = "extra";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = estado.requisitos[clave] === valor;
    input.addEventListener("change", () => { estado.requisitos[clave] = input.checked ? valor : (valor === "si" ? "no" : "1"); calcular(); });
    const texto = document.createElement("span");
    const s = document.createElement("strong"); s.textContent = titulo;
    const a = document.createElement("small"); a.textContent = ayuda;
    texto.append(s, a);
    label.append(input, texto);
    return label;
  }));
  extras.append(le, lista);
  $("detalles").replaceChildren(...preguntas, extras);
}

function elegir(id) {
  const primera = !estado.servicio;
  estado.servicio = id;
  if (primera) pintarDetalles();
  calcular();
}

/** Anima el número del rango (sin animación si el usuario la reduce). */
function animarRango(min, max) {
  const el = $("rango");
  const desde = ultimo ?? { min, max };
  ultimo = { min, max };
  if (reducido) { el.textContent = `${pesos(min)} a ${pesos(max)}`; return; }
  const inicio = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - inicio) / 380);
    const e = 1 - (1 - k) ** 3;
    el.textContent = `${pesos(desde.min + (min - desde.min) * e)} a ${pesos(desde.max + (max - desde.max) * e)}`;
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

async function calcular() {
  pedido?.abort();
  pedido = new AbortController();
  $("precio").classList.add("calculando");
  try {
    const r = await fetch("/api/cotizar/estimar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(estado),
      signal: pedido.signal,
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail);
    animarRango(d.precio_min_cop, d.precio_max_cop);
    $("tiempo").textContent = `COP · unas ${d.semanas} semanas`;
    const base = document.createElement("li");
    base.className = "base";
    base.textContent = `${d.servicio}: precio base`;
    $("detalle").replaceChildren(base, ...d.detalle.map((t) => { const li = document.createElement("li"); li.textContent = t; return li; }));
    $("aviso").hidden = !(d.advertencias.length || d.requiere_revision);
    $("aviso").textContent = d.requiere_revision ? "Por su complejidad, Yadir revisará este precio contigo antes de confirmarlo." : d.advertencias.join(" ");
    $("quiero").disabled = false;
  } catch (e) {
    if (e.name !== "AbortError") $("tiempo").textContent = e.message || "Sin conexión. Intenta de nuevo.";
  } finally {
    $("precio").classList.remove("calculando");
  }
}

$("quiero").addEventListener("click", () => {
  const form = $("formal");
  form.hidden = false;
  form.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "center" });
  setTimeout(() => form.elements.nombre.focus({ preventScroll: true }), reducido ? 0 : 400);
});

$("formal").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const boton = $("enviar");
  const error = $("error");
  error.textContent = "";
  boton.disabled = true;
  boton.textContent = "Preparando tu cotización…";
  try {
    const r = await fetch("/api/cotizar/enviar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...estado, nombre: f.get("nombre"), telefono: f.get("telefono"), consentimiento: Boolean(f.get("consentimiento")) }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail);
    location.assign(d.url);
  } catch (err) {
    error.textContent = err.message || "Sin conexión. Intenta de nuevo.";
    boton.disabled = false;
    boton.textContent = "Ver mi cotización";
  }
});

fetch("/api/cotizar/opciones")
  .then((r) => r.json())
  .then((d) => pintarServicios(d.servicios))
  .catch(() => { $("servicios").textContent = "No pudimos cargar los servicios. Recarga la página."; });
