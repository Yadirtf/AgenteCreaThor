// Conversación guiada (sin LLM): máquina de estados de la venta. Es el modo de respaldo:
// funciona sin clave de LLM, cuando el LLM falla o cuando se acaba el tope diario.
import { MODALIDAD_POR_DEFECTO, MODALIDADES, MODALIDADES_INFO, fraseModalidad } from "../dominio/modalidades";
import { explicacionCliente, formatearCop, normalizar } from "../dominio/texto";
import type { HerramientasAgente } from "../herramientas";
import { elegida, esSi, extraerNombre, ofrecer, palabrasClave, pideHumano } from "./interpretacion";
import { Respuesta } from "./respuesta";
import { leadId, type Paso, type Sesion } from "./sesion";
import * as t from "./textos";

type H = HerramientasAgente;
type Manejador = (h: H, s: Sesion, texto: string) => Promise<Respuesta>;

const SI_NO: [string, string][] = [["Sí", "si"], ["No", "no"]];
const USUARIOS: [string, string][] = [["Menos de 100", "20"], ["Entre 100 y 499", "150"], ["500 o más", "600"]];
const URGENCIA: [string, string][] = [["Urgente (menos de 1 mes)", "alta"], ["Sin afán", "normal"]];
const PRESUPUESTO: [string, string][] = [
  ["Menos de 1 millón", "500000"],
  ["Entre 1 y 3 millones", "2000000"],
  ["Más de 3 millones", "4000000"],
  ["Prefiero no decirlo", "0"],
];
const MEDIOS: [string, string][] = MODALIDADES.map((m) => [MODALIDADES_INFO[m].nombre, m]);
const QUE_SIGUE: [string, string][] = [["Sí, agendar reunión", "agendar"], [t.HABLAR_HUMANO, "humano"], ["Por ahora no", "fin"]];

const requisitos = (s: Sesion) => (s.datos.requisitos ??= {}) as Record<string, string>;
const repetir = (s: Sesion) => new Respuesta().decir(t.NO_ENTENDI).ofrecer(...s.opciones.map(([e]) => e));

// ---- Descubrimiento -------------------------------------------------------------------

function inicio(s: Sesion): Respuesta {
  s.paso = "consentimiento";
  return ofrecer(s, new Respuesta().decir(t.SALUDO, t.CONSENTIMIENTO), [["Sí, autorizo", "si"], ["No", "no"]]);
}

const consentimiento: Manejador = async (h, s, texto) => {
  if (elegida(s, texto) === "si" || esSi(texto)) {
    s.datos.consentimiento = true;
    s.paso = "nombre";
    return new Respuesta().decir(t.PEDIR_NOMBRE);
  }
  s.paso = "fin";
  const r = new Respuesta().decir(t.SIN_CONSENTIMIENTO);
  const res = await h.buscarServicios();
  for (const sv of (res.servicios as { nombre: string; precio_base_cop: number }[] | undefined) ?? []) {
    r.decir(`• ${sv.nombre}: desde ${formatearCop(sv.precio_base_cop)} COP`);
  }
  return r.ofrecer(t.REINICIAR);
};

const nombre: Manejador = async (_h, s, texto) => {
  s.datos.nombre = extraerNombre(texto) || "amigo";
  s.paso = "necesidad";
  return new Respuesta().decir(t.llenar(t.PEDIR_NECESIDAD, { nombre: s.datos.nombre }));
};

const necesidad: Manejador = async (h, s, texto) => {
  s.datos.necesidad = texto.trim().slice(0, 500);
  await h.registrarLead({
    id: leadId(s),
    nombre: s.datos.nombre ?? "Sin nombre",
    canal: s.datos.canal ?? "web",
    telefono: s.datos.telefono ?? "",
    necesidad: s.datos.necesidad,
    consentimiento_datos: true,
  });
  const servicios = await buscar(h, texto);
  if (!servicios) {
    s.paso = "fin";
    return new Respuesta().decir(t.CATALOGO_CAIDO).ofrecer(t.HABLAR_HUMANO, t.REINICIAR);
  }
  s.paso = "servicio";
  return ofrecer(s, new Respuesta().decir(t.ELEGIR_SERVICIO), servicios.map((sv) => [sv.nombre, sv.id]));
};

const servicio: Manejador = async (h, s, texto) => {
  const id = elegida(s, texto);
  if (id === null) return repetir(s);
  const detalle = (await h.detalleServicio(id)).servicio as
    | { nombre: string; descripcion: string; precio_base_cop: number; semanas_estimadas: number }
    | undefined;
  s.datos.servicio_id = id;
  const r = new Respuesta();
  if (detalle) {
    s.datos.precio_base_cop = detalle.precio_base_cop;
    r.decir(
      t.llenar(t.DETALLE, {
        nombre: detalle.nombre,
        descripcion: detalle.descripcion,
        precio: formatearCop(detalle.precio_base_cop),
        semanas: detalle.semanas_estimadas,
      }),
    );
  }
  s.paso = "pagos";
  return ofrecer(s, r.decir(t.PREGUNTA_PAGOS), SI_NO);
};

/** Busca por cada palabra clave; si nada coincide, devuelve todo el catálogo. */
async function buscar(h: H, texto: string): Promise<{ id: string; nombre: string }[] | null> {
  type Sv = { id: string; nombre: string };
  const encontrados = new Map<string, Sv>();
  for (const palabra of palabrasClave(texto).slice(0, 5)) {
    const res = await h.buscarServicios(palabra);
    if (!res.disponible) return null;
    if (res.coincide) for (const sv of res.servicios as Sv[]) encontrados.set(sv.id, sv);
  }
  if (encontrados.size) return [...encontrados.values()];
  const res = await h.buscarServicios();
  return res.disponible ? (res.servicios as Sv[]) : null;
}

// ---- Requisitos -----------------------------------------------------------------------

function pasoConOpcion(guardar: (s: Sesion, valor: string) => void, siguiente: Paso, pregunta: string, opciones: [string, string][]): Manejador {
  return async (_h, s, texto) => {
    const valor = elegida(s, texto);
    if (valor === null) return repetir(s);
    guardar(s, valor);
    s.paso = siguiente;
    return ofrecer(s, new Respuesta().decir(pregunta), opciones);
  };
}

const pagos = pasoConOpcion((s, v) => (requisitos(s).pagos = v), "usuarios", t.PREGUNTA_USUARIOS, USUARIOS);
const usuarios = pasoConOpcion((s, v) => (requisitos(s).usuarios = v), "urgencia", t.PREGUNTA_URGENCIA, URGENCIA);
const urgencia = pasoConOpcion((s, v) => (requisitos(s).urgencia = v), "presupuesto", t.PREGUNTA_PRESUPUESTO, PRESUPUESTO);
const presupuesto = pasoConOpcion((s, v) => (s.datos.presupuesto_cop = Number(v)), "decisor", t.PREGUNTA_DECISOR, SI_NO);

const decisor: Manejador = async (h, s, texto) => {
  const valor = elegida(s, texto);
  if (valor === null) return repetir(s);
  s.datos.es_decisor = valor === "si";
  s.paso = "telefono";
  if (s.datos.telefono) return telefono(h, s, ""); // por WhatsApp ya tenemos el número
  return ofrecer(s, new Respuesta().decir(t.PREGUNTA_TELEFONO), [["Omitir", ""]]);
};

const telefono: Manejador = async (h, s, texto) => {
  const digitos = [...texto].filter((c) => /[\d+]/.test(c)).join("").slice(0, 20);
  if (elegida(s, texto) === null && digitos) s.datos.telefono = digitos;
  await h.actualizarLead(leadId(s), {
    telefono: s.datos.telefono ?? "",
    presupuesto_cop: s.datos.presupuesto_cop ?? 0,
    urgencia: requisitos(s).urgencia ?? "normal",
    es_decisor: s.datos.es_decisor ?? false,
  });
  return cotizar(h, s);
};

// ---- Cierre ---------------------------------------------------------------------------

async function cotizar(h: H, s: Sesion): Promise<Respuesta> {
  const res = await h.cotizar(String(s.datos.servicio_id), leadId(s), requisitos(s));
  const c = res.cotizacion as
    | { servicio: string; precio_min_cop: number; precio_max_cop: number; semanas_estimadas: number; reglas_aplicadas: string[] }
    | undefined;
  const r = new Respuesta();
  if (c) {
    r.decir(
      t.llenar(t.COTIZACION, {
        servicio: c.servicio,
        minimo: formatearCop(c.precio_min_cop),
        maximo: formatearCop(c.precio_max_cop),
        semanas: c.semanas_estimadas,
      }),
    );
    if (c.reglas_aplicadas.length) r.decir(`${t.POR_QUE}\n${c.reglas_aplicadas.map((x) => `• ${explicacionCliente(x)}`).join("\n")}`);
    r.decir(t.ACLARACION);
  } else {
    r.decir(t.llenar(t.COTIZADOR_CAIDO, { precio: formatearCop(s.datos.precio_base_cop ?? 0) }));
  }
  s.paso = "cotizado";
  return ofrecer(s, r.decir(t.QUE_SIGUE), QUE_SIGUE);
}

const cotizado: Manejador = async (h, s, texto) => {
  const eleccion = elegida(s, texto) ?? (esSi(texto) ? "agendar" : null);
  if (eleccion === "agendar") {
    s.paso = "modalidad";
    return ofrecer(s, new Respuesta().decir(t.ELEGIR_MODALIDAD), MEDIOS);
  }
  if (eleccion === "humano") return escalar(h, s, "El cliente pidió hablar con Yadir");
  s.paso = "fin";
  return new Respuesta().decir(t.DESPEDIDA).ofrecer(t.REINICIAR);
};

const modalidad: Manejador = async (h, s, texto) => {
  const m = elegida(s, texto);
  if (m === null) return repetir(s);
  s.datos.modalidad = m;
  if (m === "otro") {
    s.paso = "modalidad_otra";
    s.opciones = [];
    return new Respuesta().decir(t.PREGUNTA_OTRO_MEDIO);
  }
  return mostrarHorarios(h, s, new Respuesta());
};

const modalidadOtra: Manejador = async (h, s, texto) => {
  s.datos.preferencia = texto.trim().slice(0, 60);
  return mostrarHorarios(h, s, new Respuesta());
};

async function mostrarHorarios(h: H, s: Sesion, r: Respuesta): Promise<Respuesta> {
  const res = await h.verDisponibilidad(7);
  if (!res.disponible) {
    s.paso = "horario_libre";
    return r.decir(t.AGENDA_CAIDA);
  }
  s.paso = "horario";
  const espacios = (res.espacios as { etiqueta: string; inicio: string }[]).slice(0, 6);
  return ofrecer(s, r.decir(t.ELEGIR_HORARIO), espacios.map((e) => [e.etiqueta, e.inicio]));
}

const horario: Manejador = async (h, s, texto) => {
  const inicioElegido = elegida(s, texto);
  if (inicioElegido === null) return repetir(s);
  const modo = String(s.datos.modalidad ?? MODALIDAD_POR_DEFECTO);
  const preferencia = String(s.datos.preferencia ?? "");
  const res = await h.agendar(leadId(s), inicioElegido, modo, preferencia);
  if (res.cita) {
    s.paso = "fin";
    const etiqueta = s.opciones.find(([, v]) => v === inicioElegido)?.[0] ?? inicioElegido;
    return new Respuesta().decir(t.llenar(t.CITA_OK, { etiqueta, como: fraseModalidad(modo, preferencia) })).ofrecer(t.REINICIAR);
  }
  if (!res.disponible) {
    s.paso = "horario_libre";
    return new Respuesta().decir(t.AGENDA_CAIDA);
  }
  return mostrarHorarios(h, s, new Respuesta().decir(t.HORARIO_TOMADO));
};

/** Plan B cuando la agenda falla: se anota la preferencia y se escala. */
const horarioLibre: Manejador = async (h, s, texto) => {
  const preferencia = texto.trim().slice(0, 200);
  await h.escalarAHumano(leadId(s), `Agenda no disponible. Horario preferido: ${preferencia}`);
  s.paso = "fin";
  return new Respuesta().decir(t.llenar(t.HORARIO_ANOTADO, { texto: preferencia })).ofrecer(t.REINICIAR);
};

async function escalar(h: H, s: Sesion, motivo: string): Promise<Respuesta> {
  await h.escalarAHumano(leadId(s), motivo);
  s.paso = "fin";
  return new Respuesta().decir(t.ESCALADO).ofrecer(t.REINICIAR);
}

const PASOS: Partial<Record<Paso, Manejador>> = {
  consentimiento,
  nombre,
  necesidad,
  servicio,
  pagos,
  usuarios,
  urgencia,
  presupuesto,
  decisor,
  telefono,
  cotizado,
  modalidad,
  modalidad_otra: modalidadOtra,
  horario,
  horario_libre: horarioLibre,
};

export class Flujo {
  constructor(private readonly h: H) {}

  async responder(s: Sesion, entrada: string | null): Promise<Respuesta> {
    const texto = (entrada ?? "").trim().slice(0, 1000);
    if (!texto || normalizar(texto) === normalizar(t.REINICIAR)) {
      reiniciar(s);
      return inicio(s);
    }
    if (s.paso === "consentimiento" && !s.opciones.length) return inicio(s); // primer mensaje por WhatsApp o Telegram
    if (pideHumano(texto) && s.datos.consentimiento) return escalar(this.h, s, `El cliente escribió: «${texto.slice(0, 200)}»`);
    const manejador = PASOS[s.paso];
    if (!manejador) return new Respuesta().decir(t.DESPEDIDA).ofrecer(t.REINICIAR);
    return manejador(this.h, s, texto);
  }
}

/** Borra la conversación pero conserva de dónde escribe el cliente. */
function reiniciar(s: Sesion): void {
  const { canal, telefono: tel } = s.datos;
  s.datos = {};
  if (canal !== undefined) s.datos.canal = canal;
  if (tel !== undefined) s.datos.telefono = tel;
  s.opciones = [];
}
