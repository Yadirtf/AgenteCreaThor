// Tipos del motor de inferencia: hechos, condiciones (SI), acciones (ENTONCES) y reglas.

export type Hechos = Record<string, unknown>;

export const OPERADORES = ["==", "!=", ">", ">=", "<", "<=", "en", "contiene", "existe", "no_existe"] as const;
export type Operador = (typeof OPERADORES)[number];

export const TIPOS_ACCION = ["asignar", "sumar", "agregar"] as const;
export type TipoAccion = (typeof TIPOS_ACCION)[number];

export interface Condicion {
  hecho: string;
  op: Operador;
  valor?: unknown;
}

export interface Accion {
  hecho: string;
  tipo: TipoAccion;
  valor: unknown;
}

export interface Regla {
  id: string;
  explicacion: string;
  prioridad: number;
  si: Condicion[];
  entonces: Accion[];
}

export interface PasoInferencia {
  ciclo: number;
  reglaId: string;
  explicacion: string;
  condiciones: string[];
  acciones: string[];
}

export interface ResultadoInferencia {
  hechos: Hechos;
  traza: PasoInferencia[];
  /** Lista legible para el cliente: «P01: +20 % por integración con pasarela de pagos». */
  reglasAplicadas: string[];
}

export class BaseConocimientoInvalida extends Error {}
export class CicloInfinito extends Error {}
