// HTML de la página pública de la cotización.
import type { CotizacionPublica } from "../datos/cotizaciones";
import { fechaLarga } from "../dominio/fechas";
import { enlaceWhatsapp } from "../dominio/negocio";
import { explicacionCliente, formatearCop, nombrePdf } from "../dominio/texto";
import { html, type Seguro } from "./plantilla";

const PASOS = [
  ["Reunión corta", "Por videollamada, llamada, WhatsApp o en persona: como prefieras."],
  ["Alcance claro", "Confirmamos juntos funcionalidades, entregas y fechas."],
  ["Propuesta formal", "Recibes el valor final y el plan de trabajo por escrito."],
] as const;

export const ICONO = {
  descargar: html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>`,
  compartir: html`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>`,
  whatsapp: html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19z"/><path d="M9 9.5c.3 2 2.3 4.2 5 5l1.3-1.2-1.8-1-.8.7c-.9-.4-1.8-1.3-2.2-2.2l.7-.8-1-1.8z"/></svg>`,
  calendario: html`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>`,
};

/** «+20 % por pagos en línea» → chip «+20 %» y texto «por pagos en línea». */
function regla(texto: string): Seguro {
  const limpio = explicacionCliente(texto);
  const m = /^([+-]\s?\d+\s?%)\s*(.*)$/.exec(limpio);
  return m
    ? html`<li><span class="chip">${m[1]!.replace(/\s/g, " ")}</span><span>${m[2]}</span></li>`
    : html`<li><span class="chip chip-neutro">i</span><span>${limpio}</span></li>`;
}

export function paginaCotizacion(c: CotizacionPublica, origen: string) {
  const fecha = fechaLarga(new Date(c.creada_en));
  const saludo = c.nombre_cliente ? `Hola, ${c.nombre_cliente}` : "Hola";
  const rango = `${formatearCop(c.precio_min_cop)} a ${formatearCop(c.precio_max_cop)}`;
  const pdf = `/c/${c.enlace}/${nombrePdf(c.id)}`;
  const whatsapp = enlaceWhatsapp(`Hola, vi mi cotización ${c.id} de ${c.servicio_nombre} y tengo una pregunta.`);
  const reglas = c.reglas_aplicadas.length ? c.reglas_aplicadas.map(regla) : [html`<li><span class="chip chip-neutro">✓</span><span>Precio base del servicio, sin ajustes adicionales.</span></li>`];

  const cuerpo = html`
<header class="barra">
  <a class="marca" href="/" aria-label="CreaThor, inicio"><img src="/img/emblema-256.png" alt="" width="34" height="34"><span>Crea<b>Thor</b></span></a>
  <span class="barra-num">Cotización <b>${c.id}</b></span>
</header>
<main class="cotz">
  <section class="cotz-heroe">
    <p class="antetitulo">Cotización orientativa · ${fecha}</p>
    <h1>${saludo}, este es el plan para tu <span class="oro">${c.servicio_nombre}</span>.</h1>
    <div class="tarjeta-precio">
      <div>
        <span class="etiqueta">Inversión estimada</span>
        <strong class="rango">${rango}</strong>
        <span class="moneda">pesos colombianos (COP)</span>
      </div>
      <div class="tiempo">
        <span class="etiqueta">Tiempo estimado</span>
        <strong>${c.semanas} <small>semanas</small></strong>
      </div>
    </div>
    <div class="acciones">
      <a class="btn btn-oro" href="${pdf}" download>${ICONO.descargar}Descargar PDF</a>
      <button class="btn btn-contorno" type="button" data-compartir data-titulo="Cotización ${c.id} · CreaThor" hidden>${ICONO.compartir}<span>Compartir</span></button>
    </div>
  </section>

  <section class="bloque">
    <h2>¿Cómo llegamos a este valor?</h2>
    <p class="bajada-bloque">Un motor de reglas calcula cada cotización. Estos son los ajustes que aplicaron a tu proyecto:</p>
    <ul class="reglas">${reglas}</ul>
    ${c.requiere_revision || c.advertencias.length
      ? html`<p class="aviso">Por las características de tu proyecto, el ingeniero revisará personalmente esta estimación antes de confirmarla.</p>`
      : ""}
  </section>

  <section class="bloque">
    <h2>Lo que sigue</h2>
    <ol class="ruta">${PASOS.map(([t, d], i) => html`<li><span class="num">${i + 1}</span><div><strong>${t}</strong><p>${d}</p></div></li>`)}</ol>
  </section>

  <section class="cierre">
    <div>
      <h2>¿Le damos vida a tu proyecto?</h2>
      <p>Agenda una reunión sin compromiso en segundos. El valor final se confirma contigo.</p>
    </div>
    <div class="cierre-acciones">
      <a class="btn btn-oro" href="/agendar.html?c=${c.enlace}">${ICONO.calendario}Elegir día y hora</a>
      <a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Preguntar por WhatsApp</a>
    </div>
  </section>

  <p class="letra-pequena">Valor de referencia calculado con la información de tu conversación. No es una factura ni una cuenta de cobro. Tus datos se tratan según nuestra <a href="/privacidad.html">política de privacidad</a>.</p>
</main>`;

  return {
    titulo: `Cotización ${c.id} · ${c.servicio_nombre} · CreaThor`,
    descripcion: `${c.servicio_nombre}: ${rango} COP en unas ${c.semanas} semanas. Precio explicado punto por punto.`,
    estilos: ["/sitio.css", "/cotizacion.css"],
    scripts: ["/cotizacion.js"],
    imagen: `${origen}/img/compartir.jpg`,
    cuerpo,
  };
}

export function noEncontrada() {
  return {
    titulo: "Cotización no disponible · CreaThor",
    descripcion: "Este enlace no existe o la cotización fue retirada.",
    estilos: ["/sitio.css", "/cotizacion.css"],
    cuerpo: html`
<main class="cotz cotz-vacia">
  <img src="/img/emblema-256.png" alt="" width="96" height="96">
  <h1>No encontramos esta cotización</h1>
  <p>Puede que el enlace esté incompleto o que la cotización se haya retirado a petición del cliente.</p>
  <a class="btn btn-oro" href="/#chat">Pedir una cotización nueva</a>
</main>`,
  };
}
