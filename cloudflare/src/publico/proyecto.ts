// Portal del cliente (/proyecto/<token>): en qué va su proyecto, sin tener que preguntar.
import { RepositorioResenas, RepositorioSoporte } from "../datos/postventa";
import { RepositorioProyectos } from "../datos/proyectos";
import type { Resena, Solicitud } from "../dominio/postventa";
import { fechaLarga } from "../dominio/fechas";
import { enlaceWhatsapp } from "../dominio/negocio";
import { avance, type Proyecto } from "../dominio/proyecto";
import { html as respuestaHtml } from "../http/respuestas";
import type { Contexto } from "../http/rutas";
import { documento, html } from "./plantilla";
import { ICONO } from "./vista_cotizacion";
import { bloqueResena, bloqueSoporte, type Resultado } from "./vista_postventa";

const RESULTADOS: readonly Resultado[] = ["soporte", "resena", "error-soporte", "error-resena"];

interface Postventa {
  solicitudes: Solicitud[];
  resena: Resena | null;
  resultado: Resultado;
}

const ESTADO_HITO = { pendiente: "Por empezar", en_curso: "En curso", listo: "Listo" } as const;
const ESTADO_PROYECTO = { activo: "En marcha", pausado: "En pausa", terminado: "Terminado" } as const;

function pagina(p: Proyecto, pv: Postventa) {
  const pct = avance(p.hitos);
  const whatsapp = enlaceWhatsapp(`Hola Yadir, te escribo por el proyecto ${p.nombre} (${p.id}).`);
  return {
    titulo: `${p.nombre} · Avance · CreaThor`,
    descripcion: `Avance del proyecto ${p.nombre}: ${pct} %.`,
    estilos: ["/sitio.css", "/cotizacion.css", "/proyecto.css"],
    cuerpo: html`
<header class="barra">
  <a class="marca" href="/" aria-label="CreaThor, inicio"><img src="/img/emblema-256.png" alt="" width="34" height="34"><span>Crea<b>Thor</b></span></a>
  <span class="barra-num">Proyecto <b>${p.id}</b></span>
</header>
<main class="cotz portal">
  <section class="cotz-heroe">
    <p class="antetitulo">Tu proyecto · ${ESTADO_PROYECTO[p.estado]}</p>
    <h1>${p.nombre}</h1>
    <div class="avance">
      <div class="avance-cifra"><strong>${pct}</strong><span>%</span></div>
      <div class="avance-barra"><progress max="100" value="${pct}" aria-label="Avance del proyecto">${pct} %</progress>
        <small>${p.hitos.filter((h) => h.estado === "listo").length} de ${p.hitos.length} etapas listas · actualizado el ${fechaLarga(new Date(p.actualizado_en))}</small></div>
    </div>
  </section>

  <section class="bloque">
    <h2>Etapas</h2>
    <ol class="etapas-portal">${p.hitos.map((h, i) => html`<li class="${h.estado}">
      <span class="punto" aria-hidden="true">${h.estado === "listo" ? "✓" : i + 1}</span>
      <div><strong>${h.nombre}</strong><small>${ESTADO_HITO[h.estado]}${h.listo_en ? ` · ${fechaLarga(new Date(h.listo_en))}` : ""}</small></div>
    </li>`)}</ol>
  </section>

  <section class="bloque">
    <h2>Novedades</h2>
    <ul class="novedades">${p.novedades.map((n) => html`<li><time datetime="${n.en}">${fechaLarga(new Date(n.en))}</time><p>${n.texto}</p></li>`)}</ul>
  </section>

  ${bloqueResena(p, pv.resena, pv.resultado)}
  ${bloqueSoporte(p, pv.solicitudes, pv.resultado)}

  <section class="cierre">
    <div><h2>¿Prefieres hablarlo?</h2><p>Escríbele directo a Yadir o agenda una reunión de seguimiento.</p></div>
    <div class="cierre-acciones">
      <a class="btn btn-whatsapp" href="${whatsapp}" target="_blank" rel="noopener">${ICONO.whatsapp}Escribirle a Yadir</a>
      <a class="btn btn-oro" href="/agendar.html">${ICONO.calendario}Agendar reunión</a>
    </div>
  </section>
  <p class="letra-pequena">Este enlace es privado: compártelo solo con tu equipo.</p>
</main>`,
  };
}

export async function verProyecto({ env, params, url }: Contexto): Promise<Response> {
  const p = await new RepositorioProyectos(env.DB).porEnlace(params.token ?? "");
  if (!p) {
    return respuestaHtml(documento({
      titulo: "Proyecto no disponible · CreaThor",
      descripcion: "Este enlace no existe.",
      estilos: ["/sitio.css", "/cotizacion.css"],
      cuerpo: html`<main class="cotz cotz-vacia"><img src="/img/emblema-256.png" alt="" width="96" height="96"><h1>No encontramos este proyecto</h1><p>Revisa que el enlace esté completo.</p><a class="btn btn-oro" href="/">Ir a CreaThor</a></main>`,
    }), 404);
  }
  const [solicitudes, resena] = await Promise.all([new RepositorioSoporte(env.DB).deProyecto(p.id), new RepositorioResenas(env.DB).deProyecto(p.id)]);
  const r = url.searchParams.get("r") as Resultado;
  return respuestaHtml(documento(pagina(p, { solicitudes, resena, resultado: RESULTADOS.includes(r) ? r : null })));
}
