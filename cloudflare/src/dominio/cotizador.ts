// Sistema experto de precios: catálogo → hechos → motor de reglas → rango de precio.
import reglasPrecio from "../conocimiento/reglas_precio.yaml";
import { cargarReglas } from "../motor/cargador";
import { MotorInferencia } from "../motor/motor";
import type { Hechos, Regla } from "../motor/tipos";
import type { Servicio } from "./catalogo";

const MARGEN_BASE_PCT = 20;
const REDONDEO_COP = 10_000;
const VERDADERO = new Set(["si", "sí", "true", "1", "yes", "x"]);

// Lista blanca: el cliente no puede inyectar hechos derivados como recargo_pct.
const CONVERSORES: Record<string, (v: string) => unknown> = {
  usuarios: entero,
  integraciones: entero,
  sedes: entero,
  idiomas: entero,
  pagos: (v) => VERDADERO.has(v.trim().toLowerCase()),
  diseno_personalizado: (v) => VERDADERO.has(v.trim().toLowerCase()),
  mantenimiento: (v) => VERDADERO.has(v.trim().toLowerCase()),
  urgencia: (v) => (["alta", "urgente", "si", "sí"].includes(v.trim().toLowerCase()) ? "alta" : "normal"),
};
export const REQUISITOS_SOPORTADOS = Object.keys(CONVERSORES);

function entero(v: string): number {
  if (!/^\s*\d+\s*$/.test(v)) throw new Error("no es un entero no negativo");
  return Number.parseInt(v, 10);
}

/** Requisitos en texto → hechos tipados. Claves desconocidas o valores inválidos se ignoran. */
export function aHechos(requisitos: Record<string, string>): Hechos {
  const hechos: Hechos = {};
  for (const [clave, valor] of Object.entries(requisitos)) {
    const k = clave.trim().toLowerCase();
    const conversor = CONVERSORES[k];
    if (!conversor) continue;
    try {
      hechos[k] = conversor(String(valor));
    } catch {
      // valor inválido: se ignora en vez de romper la cotización
    }
  }
  return hechos;
}

export interface Estimacion {
  precio_min_cop: number;
  precio_max_cop: number;
  semanas: number;
  reglas_aplicadas: string[];
  advertencias: string[];
  requiere_revision_humana: boolean;
}

const redondear = (v: number) => Math.round(v / REDONDEO_COP) * REDONDEO_COP;

export class Calculadora {
  constructor(private readonly motor: MotorInferencia) {}

  estimar(servicio: Servicio, requisitos: Record<string, string>): Estimacion {
    const r = this.motor.inferir({ servicio_id: servicio.id, categoria: servicio.categoria, ...aHechos(requisitos) });
    const h = r.hechos;
    const precio = (servicio.precio_base_cop * (100 + Number(h.recargo_pct ?? 0))) / 100;
    const margen = MARGEN_BASE_PCT + Number(h.margen_extra_pct ?? 0);
    return {
      precio_min_cop: redondear(precio),
      precio_max_cop: redondear((precio * (100 + margen)) / 100),
      semanas: servicio.semanas_estimadas + Number(h.semanas_extra ?? 0),
      reglas_aplicadas: r.reglasAplicadas,
      advertencias: Array.isArray(h.advertencias) ? h.advertencias.map(String) : [],
      requiere_revision_humana: Boolean(h.requiere_revision_humana),
    };
  }
}

/** Reglas de precio tal como vienen en el YAML (la semilla del editor del panel). */
export const REGLAS_PRECIO = cargarReglas(reglasPrecio);
export const CALCULADORA = new Calculadora(new MotorInferencia(REGLAS_PRECIO));
export const calculadoraCon = (reglas: readonly Regla[]) => new Calculadora(new MotorInferencia(reglas));
