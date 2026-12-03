// HTML de la propuesta formal (/p/<token>): alcance, plan por hitos, pagos y la decisión del cliente.
import { fechaLarga } from "../dominio/fechas";
import { enlaceWhatsapp } from "../dominio/negocio";
import { vigente, type Propuesta } from "../dominio/propuesta";
import { formatearCop } from "../dominio/texto";
import { html, type Seguro } from "./plantilla";
import { ICONO } from "./vista_cotizacion";

const CHECK = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;
const IMPRIMIR = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/></svg>`;

export interface DatosVista {
  p: Propuesta;
  cliente: string;
  portal: string | null;
}

function decision({ p, portal }: DatosVista, ahora: Date): Seguro {
  const whatsapp = enlaceWhatsapp(`Hola, tengo una pregunta sobre la propuesta ${p.id} (${p.titulo}).`);
  if (p.estado === "aceptada") {
    return html`<section class="cierre decision-hecha"><div><h2>¡Propuesta aceptada! 🎉</h2><p>Gracias por confiar en CreaThor. Ya arrancamos y puedes seguir cada etapa en tu portal.</p></div>
      <div class="cierre-acciones">${portal ? html`<a class="btn btn-oro" href="${portal}">Ver el avance de mi proyecto</a>` : ""}<a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Escribirle a Yadir</a></div></section>`;
  }
  if (p.estado === "rechazada") {
    return html`<section class="cierre"><div><h2>Gracias por tu respuesta</h2><p>Registramos que esta propuesta no es para ti ahora. Si algo cambia, escríbenos y la ajustamos.</p></div>
      <div class="cierre-acciones"><a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Hablar con Yadir</a></div></section>`;
  }
  if (!vigente(p, ahora)) {
    return html`<section class="cierre"><div><h2>Esta propuesta venció</h2><p>Escríbenos y te la renovamos con los precios actuales.</p></div>
      <div class="cierre-acciones"><a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Pedir que la renueven</a></div></section>`;
  }
  return html`<section class="cierre decision" id="decidir">
    <div><h2>¿Empezamos?</h2><p>Al aceptar, separamos tu lugar en la agenda y abrimos el portal de tu proyecto.</p></div>
    <form class="aceptar" id="aceptar" data-enlace="${p.enlace}">
      <label class="autorizo"><input type="checkbox" name="conforme" required> <span>Leí y acepto el alcance, el valor de ${formatearCop(p.valor_cop)} y las condiciones de esta propuesta.</span></label>
      <div class="cierre-acciones">
        <button class="btn btn-oro" type="submit">${CHECK}Aceptar propuesta</button>
        <a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Tengo preguntas</a>
      </div>
      <p class="error" role="alert"></p>
    </form>
    <details class="rechazar"><summary>No me interesa por ahora</summary>
      <form id="rechazar" data-enlace="${p.enlace}"><textarea name="motivo" maxlength="500" rows="2" placeholder="¿Nos cuentas por qué? (opcional, nos ayuda a mejorar)"></textarea><button class="btn btn-contorno-oscuro" type="submit">Enviar respuesta</button></form>
    </details>
  </section>`;
}

export function paginaPropuesta(d: DatosVista, origen: string, ahora = new Date()) {
  const { p } = d;
  const fecha = fechaLarga(new Date(p.enviada_en ?? p.creada_en));
  const vence = fechaLarga(new Date(new Date(p.enviada_en ?? ahora).getTime() + p.validez_dias * 86_400_000));
  const cuerpo = html`
<header class="barra">
  <a class="marca" href="/" aria-label="CreaThor, inicio"><img src="/img/emblema-256.png" alt="" width="34" height="34"><span>Crea<b>Thor</b></span></a>
  <span class="barra-num">Propuesta <b>${p.id}</b></span>
</header>
${p.estado === "borrador" ? html`<p class="vista-previa">Vista previa: el cliente aún no recibe esta propuesta.</p>` : ""}
<main class="cotz propuesta">
  <section class="cotz-heroe">
    <p class="antetitulo">Propuesta formal · ${fecha}</p>
    <h1>${p.titulo}</h1>
    ${d.cliente ? html`<p class="para">Preparada para ${d.cliente}</p>` : ""}
    <div class="tarjeta-precio">
      <div><span class="etiqueta">Inversión total</span><strong class="rango">${formatearCop(p.valor_cop)}</strong><span class="moneda">pesos colombianos (COP)</span></div>
      <div class="tiempo"><span class="etiqueta">Duración</span><strong>${p.semanas} <small>semanas</small></strong></div>
      ${p.estado === "enviada" ? html`<div class="tiempo"><span class="etiqueta">Vigente hasta</span><strong class="vence">${vence}</strong></div>` : ""}
    </div>
    <div class="acciones">
      <button class="btn btn-contorno" type="button" data-imprimir>${IMPRIMIR}Guardar en PDF</button>
      ${p.estado === "enviada" && vigente(p, ahora) ? html`<a class="btn btn-oro" href="#decidir">${CHECK}Aceptar propuesta</a>` : ""}
    </div>
  </section>

  ${p.resumen ? html`<section class="bloque"><h2>Lo que vamos a resolver</h2><p class="texto-largo">${p.resumen}</p></section>` : ""}

  <section class="bloque">
    <h2>Qué incluye</h2>
    <ul class="alcance">${p.alcance.map((a) => html`<li>${CHECK}<span>${a}</span></li>`)}</ul>
  </section>

  <section class="bloque">
    <h2>Plan de trabajo y pagos</h2>
    <p class="bajada-bloque">Pagas cada etapa cuando está terminada. Sin anticipos sorpresa.</p>
    <ol class="hitos">${p.hitos.map((h, i) => html`<li>
      <span class="num">${i + 1}</span>
      <div class="hito-texto"><strong>${h.nombre}</strong><small>${h.semanas} ${h.semanas === 1 ? "semana" : "semanas"}</small></div>
      <div class="hito-pago"><strong>${formatearCop(Math.round((p.valor_cop * h.pago_pct) / 100))}</strong><small>${h.pago_pct} %</small></div>
    </li>`)}</ol>
  </section>

  ${p.condiciones ? html`<section class="bloque"><h2>Condiciones</h2><p class="texto-largo">${p.condiciones}</p></section>` : ""}

  ${decision(d, ahora)}

  <p class="letra-pequena">Propuesta ${p.id} de CreaThor · Ingeniería de software · Putumayo, Colombia. Tus datos se tratan según nuestra <a href="/privacidad.html">política de privacidad</a>.</p>
</main>`;

  return {
    titulo: `Propuesta ${p.id} · ${p.titulo} · CreaThor`,
    descripcion: `${p.titulo}: ${formatearCop(p.valor_cop)} COP en ${p.semanas} semanas.`,
    estilos: ["/sitio.css", "/cotizacion.css", "/agendar.css", "/propuesta.css"],
    scripts: ["/propuesta.js"],
    imagen: `${origen}/img/compartir.jpg`,
    cuerpo,
  };
}
