// Leads, embudo de ventas y calificación con reglas_calificacion.yaml.
import reglasCalificacion from "../conocimiento/reglas_calificacion.yaml";
import { cargarReglas } from "../motor/cargador";
import { MotorInferencia } from "../motor/motor";
import type { Etapa } from "./etapas";

export type { Etapa } from "./etapas";
export const CANALES = ["web", "whatsapp", "telegram", "consola"] as const;
export type CanalLead = (typeof CANALES)[number];

export interface Lead {
  id: string;
  nombre: string;
  canal: CanalLead;
  telefono: string;
  negocio: string;
  necesidad: string;
  presupuesto_cop: number;
  urgencia: "alta" | "normal";
  es_decisor: boolean;
  consentimiento_datos: boolean;
  etapa: Etapa;
  puntaje: number;
  calificado: boolean;
  prioridad: string;
  explicacion: string[];
  ultima_cotizacion: Record<string, unknown>;
  pidio_humano: boolean;
  creado_en: string;
  actualizado_en: string;
}

/** Campos que el chat puede escribir; el resto lo deciden las reglas. */
export const CAMPOS_EDITABLES = ["nombre", "telefono", "negocio", "necesidad", "presupuesto_cop", "urgencia", "es_decisor", "canal"] as const;
export type CambiosLead = Partial<Pick<Lead, (typeof CAMPOS_EDITABLES)[number]>>;

export function nuevoLead(datos: CambiosLead & { id: string; consentimiento_datos: boolean }): Lead {
  const ahora = new Date().toISOString();
  return {
    nombre: "Cliente",
    canal: "web",
    telefono: "",
    negocio: "",
    necesidad: "",
    presupuesto_cop: 0,
    urgencia: "normal",
    es_decisor: false,
    etapa: "nuevo",
    puntaje: 0,
    calificado: false,
    prioridad: "normal",
    explicacion: [],
    ultima_cotizacion: {},
    pidio_humano: false,
    creado_en: ahora,
    actualizado_en: ahora,
    ...limpiarCambios(datos),
    id: datos.id,
    consentimiento_datos: datos.consentimiento_datos,
  };
}

/** Valida y recorta lo que llega del chat (equivale a los esquemas pydantic). */
export function limpiarCambios(c: Record<string, unknown>): CambiosLead {
  const r: CambiosLead = {};
  const txt = (v: unknown, max: number) => String(v).trim().slice(0, max);
  if (c.nombre != null && String(c.nombre).trim()) r.nombre = txt(c.nombre, 120);
  if (c.telefono != null) r.telefono = String(c.telefono).replace(/[^\d+]/g, "").slice(0, 20);
  if (c.negocio != null) r.negocio = txt(c.negocio, 500);
  if (c.necesidad != null) r.necesidad = txt(c.necesidad, 500);
  if (c.presupuesto_cop != null) {
    const n = Math.trunc(Number(c.presupuesto_cop));
    if (Number.isFinite(n) && n >= 0 && n <= 10_000_000_000) r.presupuesto_cop = n;
  }
  if (c.urgencia === "alta" || c.urgencia === "normal") r.urgencia = c.urgencia;
  if (typeof c.es_decisor === "boolean") r.es_decisor = c.es_decisor;
  if (typeof c.canal === "string" && (CANALES as readonly string[]).includes(c.canal)) r.canal = c.canal as CanalLead;
  return r;
}

export function hechosDe(lead: Lead): Record<string, unknown> {
  return {
    presupuesto_cop: lead.presupuesto_cop,
    urgencia: lead.urgencia,
    es_decisor: lead.es_decisor,
    cotizado: Object.keys(lead.ultima_cotizacion).length > 0,
    cita_agendada: lead.etapa === "cita_agendada",
    pidio_humano: lead.pidio_humano,
  };
}

export class Calificador {
  constructor(private readonly motor: MotorInferencia) {}

  calificar(lead: Lead): Lead {
    const r = this.motor.inferir(hechosDe(lead));
    return {
      ...lead,
      puntaje: Math.min(Math.trunc(Number(r.hechos.puntaje ?? 0)), 100),
      calificado: Boolean(r.hechos.calificado),
      prioridad: String(r.hechos.prioridad ?? "normal"),
      explicacion: r.reglasAplicadas,
    };
  }
}

export const CALIFICADOR = new Calificador(new MotorInferencia(cargarReglas(reglasCalificacion)));

export function resumenLead(lead: Lead): Record<string, unknown> {
  return {
    nombre: lead.nombre,
    telefono: lead.telefono,
    negocio: lead.negocio,
    necesidad: lead.necesidad,
    puntaje: lead.puntaje,
    explicacion: lead.explicacion,
  };
}
