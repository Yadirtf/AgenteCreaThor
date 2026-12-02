// Disponibilidad del ingeniero (hora de Bogotá). El horario y los bloqueos se editan en el
// panel; si aún no hay nada guardado se usa el horario por defecto: lunes a viernes 8-11 y
// 14-17, sábados 9-11.
import { desdeBogota, enBogota } from "./fechas";

/** Índice 0 = lunes … 6 = domingo → horas de inicio de cada reunión (de una hora). */
export type Horario = Record<number, number[]>;

export const HORARIO_POR_DEFECTO: Horario = {
  0: [8, 9, 10, 14, 15, 16],
  1: [8, 9, 10, 14, 15, 16],
  2: [8, 9, 10, 14, 15, 16],
  3: [8, 9, 10, 14, 15, 16],
  4: [8, 9, 10, 14, 15, 16],
  5: [9, 10],
};
/** Compatibilidad con el nombre anterior. */
export const HORAS_POR_DIA = HORARIO_POR_DEFECTO;
export const HORA_MINIMA = 6;
export const HORA_MAXIMA = 21;

/** Rango de tiempo sin reuniones (viaje, festivo, vacaciones). */
export interface Bloqueo {
  id: string;
  desde: Date;
  hasta: Date;
  motivo: string;
}

export interface Disponibilidad {
  horario: Horario;
  bloqueos: Bloqueo[];
}

export const DISPONIBILIDAD_POR_DEFECTO: Disponibilidad = { horario: HORARIO_POR_DEFECTO, bloqueos: [] };

export const ANTICIPACION_MINIMA_MS = 2 * 3600 * 1000;
const DURACION_CITA_MS = 3600 * 1000;
export const MODALIDADES = ["videollamada", "presencial_villagarzon", "presencial_mocoa"] as const;
export type Modalidad = (typeof MODALIDADES)[number];

const bloqueado = (inicio: Date, bloqueos: Bloqueo[]) =>
  bloqueos.some((b) => inicio.getTime() < b.hasta.getTime() && inicio.getTime() + DURACION_CITA_MS > b.desde.getTime());

export function esHorarioLaboral(inicio: Date, d: Disponibilidad = DISPONIBILIDAD_POR_DEFECTO): boolean {
  const p = enBogota(inicio);
  return (
    p.minuto === 0 && p.segundo === 0 && inicio.getUTCMilliseconds() === 0 &&
    (d.horario[p.diaSemana] ?? []).includes(p.hora) && !bloqueado(inicio, d.bloqueos)
  );
}

export function espaciosLibres(ahora: Date, dias: number, ocupados: Date[], maximo = 50, d: Disponibilidad = DISPONIBILIDAD_POR_DEFECTO): Date[] {
  const tomados = new Set(ocupados.map((o) => o.getTime()));
  const limite = ahora.getTime() + ANTICIPACION_MINIMA_MS;
  const hoy = enBogota(ahora);
  const libres: Date[] = [];
  for (let i = 0; i < dias; i++) {
    const dia = enBogota(desdeBogota(hoy.anio, hoy.mes, hoy.dia + i, 12));
    for (const hora of d.horario[dia.diaSemana] ?? []) {
      const inicio = desdeBogota(dia.anio, dia.mes, dia.dia, hora);
      if (inicio.getTime() >= limite && !tomados.has(inicio.getTime()) && !bloqueado(inicio, d.bloqueos)) {
        libres.push(inicio);
        if (libres.length >= maximo) return libres;
      }
    }
  }
  return libres;
}

/** Valida y ordena un horario que llega del panel: días 0-6, horas enteras en el rango permitido. */
export function limpiarHorario(crudo: unknown): Horario | null {
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) return null;
  const horario: Horario = {};
  for (const [dia, horas] of Object.entries(crudo)) {
    const d = Number(dia);
    if (!Number.isInteger(d) || d < 0 || d > 6 || !Array.isArray(horas)) return null;
    const validas = [...new Set(horas.map(Number))].filter((h) => Number.isInteger(h) && h >= HORA_MINIMA && h <= HORA_MAXIMA).sort((a, b) => a - b);
    if (validas.length !== horas.length) return null;
    if (validas.length) horario[d] = validas;
  }
  return horario;
}
