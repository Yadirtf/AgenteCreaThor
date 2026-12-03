// Bloques del portal del proyecto: soporte (pedir ayuda y ver respuestas) y reseña al terminar.
// Formularios HTML normales: funcionan sin JavaScript y vuelven al portal con el resultado.
import { fechaLarga } from "../dominio/fechas";
import { ESTADOS_SOLICITUD, TIPOS_SOLICITUD, type Resena, type Solicitud } from "../dominio/postventa";
import { avance, type Proyecto } from "../dominio/proyecto";
import { html, type Seguro } from "./plantilla";

export type Resultado = "soporte" | "resena" | "error-soporte" | "error-resena" | null;

const aviso = (texto: string, error = false) => html`<p class="portal-aviso${error ? " error" : ""}" role="${error ? "alert" : "status"}">${texto}</p>`;

function solicitud(s: Solicitud): Seguro {
  return html`<li class="solicitud" data-estado="${s.estado}">
    <div class="solicitud-cabeza"><strong>${TIPOS_SOLICITUD[s.tipo]}${s.urgente ? " · urgente" : ""}</strong><span class="sello">${ESTADOS_SOLICITUD[s.estado]}</span></div>
    <p>${s.texto}</p>
    <small>${fechaLarga(new Date(s.creada_en))}</small>
    ${s.respuesta ? html`<blockquote><b>Yadir:</b> ${s.respuesta}</blockquote>` : ""}
  </li>`;
}

export function bloqueSoporte(p: Proyecto, solicitudes: Solicitud[], r: Resultado): Seguro {
  return html`<section class="bloque" id="soporte" aria-labelledby="t-soporte">
    <h2 id="t-soporte">¿Necesitas algo?</h2>
    <p class="bajada-bloque">Reporta un fallo, pide un cambio o pregunta lo que quieras. Le llega a Yadir al instante y aquí ves la respuesta.</p>
    ${r === "soporte" ? aviso("¡Recibido! Te respondemos aquí mismo y por WhatsApp.") : ""}
    ${r === "error-soporte" ? aviso("Revisa el formulario: elige qué necesitas y cuéntanos al menos 10 caracteres.", true) : ""}
    <form class="portal-form" method="post" action="/proyecto/${p.enlace}/soporte">
      <fieldset class="tipos"><legend>¿Qué necesitas?</legend>
        ${Object.entries(TIPOS_SOLICITUD).map(([v, t], i) => html`<label><input type="radio" name="tipo" value="${v}" required${i === 0 ? html` checked` : ""}><span>${t}</span></label>`)}
      </fieldset>
      <label class="campo"><span>Cuéntanos</span><textarea name="texto" rows="4" minlength="10" maxlength="2000" required placeholder="Ej.: Al pagar con Nequi la app se queda cargando."></textarea></label>
      <div class="portal-form-pie">
        <label class="check"><input type="checkbox" name="urgente" value="si"><span>Es urgente: está frenando mi negocio</span></label>
        <button class="btn btn-oro" type="submit">Enviar</button>
      </div>
    </form>
    ${solicitudes.length ? html`<h3 class="sub">Tus solicitudes</h3><ul class="solicitudes">${solicitudes.map(solicitud)}</ul>` : ""}
  </section>`;
}

const estrellas = (n: number) => html`<span class="estrellas" role="img" aria-label="${n} de 5 estrellas">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>`;

/** Se ofrece cuando el proyecto termina (o todas sus etapas están listas). */
export function bloqueResena(p: Proyecto, resena: Resena | null, r: Resultado): Seguro {
  if (p.estado !== "terminado" && avance(p.hitos) < 100) return html``;
  if (resena && r !== "error-resena") {
    return html`<section class="bloque resena-hecha" id="resena">
      ${r === "resena" ? aviso("¡Gracias! Tu opinión nos ayuda muchísimo.") : ""}
      <h2>Tu reseña</h2>${estrellas(resena.estrellas)}<p class="cita">«${resena.texto}»</p><small>${resena.autor}${resena.negocio ? ` · ${resena.negocio}` : ""}</small>
    </section>`;
  }
  return html`<section class="bloque" id="resena" aria-labelledby="t-resena">
    <h2 id="t-resena">¿Cómo te fue con CreaThor?</h2>
    <p class="bajada-bloque">Tu proyecto está listo. Una reseña corta ayuda a otros negocios a confiar en nosotros.</p>
    ${r === "error-resena" ? aviso("Revisa el formulario: elige las estrellas, escribe tu opinión (10 caracteres o más) y tu nombre.", true) : ""}
    <form class="portal-form" method="post" action="/proyecto/${p.enlace}/resena">
      <fieldset class="calificar"><legend>Tu calificación</legend>
        <div class="calificar-estrellas">${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" id="e${n}" name="estrellas" value="${n}" required><label for="e${n}" title="${n} de 5">★<span class="lector">${n} de 5</span></label>`)}</div>
      </fieldset>
      <label class="campo"><span>Tu opinión</span><textarea name="texto" rows="3" minlength="10" maxlength="800" required placeholder="¿Qué fue lo que más te sirvió?"></textarea></label>
      <div class="campos-dos">
        <label class="campo"><span>Tu nombre</span><input name="autor" maxlength="60" required autocomplete="name"></label>
        <label class="campo"><span>Tu negocio <i>(opcional)</i></span><input name="negocio" maxlength="80" autocomplete="organization"></label>
      </div>
      <div class="portal-form-pie">
        <label class="check"><input type="checkbox" name="publicar" value="si" checked><span>Pueden mostrarla en el sitio de CreaThor con mi nombre</span></label>
        <button class="btn btn-oro" type="submit">Enviar reseña</button>
      </div>
    </form>
  </section>`;
}
