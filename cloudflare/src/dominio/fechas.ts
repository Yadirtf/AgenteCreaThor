// Fechas en hora de Colombia. Colombia es UTC-5 todo el año (sin horario de verano), así que
// se usa un desfase fijo: no depende de la base de zonas horarias del entorno.

export const DESFASE_BOGOTA_MS = -5 * 3600 * 1000;
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** Índice 0 = lunes, como `weekday()` en Python. */
export const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export interface PartesBogota {
  anio: number;
  mes: number; // 1-12
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
  diaSemana: number; // 0 = lunes … 6 = domingo
}

export function enBogota(momento: Date): PartesBogota {
  const d = new Date(momento.getTime() + DESFASE_BOGOTA_MS);
  return {
    anio: d.getUTCFullYear(),
    mes: d.getUTCMonth() + 1,
    dia: d.getUTCDate(),
    hora: d.getUTCHours(),
    minuto: d.getUTCMinutes(),
    segundo: d.getUTCSeconds(),
    diaSemana: (d.getUTCDay() + 6) % 7,
  };
}

/** Instante UTC de una fecha y hora dadas en Bogotá. */
export function desdeBogota(anio: number, mes: number, dia: number, hora = 0): Date {
  return new Date(Date.UTC(anio, mes - 1, dia, hora) - DESFASE_BOGOTA_MS);
}

const dos = (n: number) => String(n).padStart(2, "0");

/** ISO 8601 con desfase de Colombia: «2026-12-02T08:00:00-05:00». */
export function isoBogota(momento: Date): string {
  const p = enBogota(momento);
  return `${p.anio}-${dos(p.mes)}-${dos(p.dia)}T${dos(p.hora)}:${dos(p.minuto)}:${dos(p.segundo)}-05:00`;
}

/** «8:00 a. m.» (formato de 12 horas usado en Colombia). */
export function horaCorta(momento: Date): string {
  const p = enBogota(momento);
  return `${p.hora % 12 || 12}:${dos(p.minuto)} ${p.hora < 12 ? "a. m." : "p. m."}`;
}

/** «30 de noviembre de 2026». */
export function fechaLarga(momento: Date): string {
  const p = enBogota(momento);
  return `${p.dia} de ${MESES[p.mes - 1]} de ${p.anio}`;
}

/** «30 de noviembre de 2026, 5:48 p. m. (hora de Colombia)». */
export function fechaYHora(momento: Date): string {
  return `${fechaLarga(momento)}, ${horaCorta(momento)} (hora de Colombia)`;
}

/** Etiqueta de un espacio de agenda: «martes 2/12 · 8:00 a. m.». */
export function etiquetaEspacio(momento: Date): string {
  const p = enBogota(momento);
  return `${DIAS[p.diaSemana]} ${p.dia}/${p.mes} · ${horaCorta(momento)}`;
}

/** Para el prompt del LLM: «martes 2026-12-01 09:45». */
export function ahoraTexto(momento: Date): string {
  const p = enBogota(momento);
  return `${DIAS[p.diaSemana]} ${p.anio}-${dos(p.mes)}-${dos(p.dia)} ${dos(p.hora)}:${dos(p.minuto)}`;
}
