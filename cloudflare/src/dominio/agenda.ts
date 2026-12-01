// Disponibilidad del ingeniero (hora de Bogotá): lunes a viernes 8-11 y 14-17, sábados 9-11.
import { desdeBogota, enBogota } from "./fechas";

export const HORAS_POR_DIA: Record<number, number[]> = {
  0: [8, 9, 10, 14, 15, 16],
  1: [8, 9, 10, 14, 15, 16],
  2: [8, 9, 10, 14, 15, 16],
  3: [8, 9, 10, 14, 15, 16],
  4: [8, 9, 10, 14, 15, 16],
  5: [9, 10],
};
export const ANTICIPACION_MINIMA_MS = 2 * 3600 * 1000;
export const MODALIDADES = ["videollamada", "presencial_villagarzon", "presencial_mocoa"] as const;
export type Modalidad = (typeof MODALIDADES)[number];

export function esHorarioLaboral(inicio: Date): boolean {
  const p = enBogota(inicio);
  return p.minuto === 0 && p.segundo === 0 && inicio.getUTCMilliseconds() === 0 && (HORAS_POR_DIA[p.diaSemana] ?? []).includes(p.hora);
}

export function espaciosLibres(ahora: Date, dias: number, ocupados: Date[], maximo = 50): Date[] {
  const tomados = new Set(ocupados.map((o) => o.getTime()));
  const limite = ahora.getTime() + ANTICIPACION_MINIMA_MS;
  const hoy = enBogota(ahora);
  const libres: Date[] = [];
  for (let i = 0; i < dias; i++) {
    const dia = enBogota(desdeBogota(hoy.anio, hoy.mes, hoy.dia + i, 12));
    for (const hora of HORAS_POR_DIA[dia.diaSemana] ?? []) {
      const inicio = desdeBogota(dia.anio, dia.mes, dia.dia, hora);
      if (inicio.getTime() >= limite && !tomados.has(inicio.getTime())) {
        libres.push(inicio);
        if (libres.length >= maximo) return libres;
      }
    }
  }
  return libres;
}
