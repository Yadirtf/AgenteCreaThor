// Preparación de reunión: una hora antes de cada cita te llega la ficha del cliente por Telegram.
import type { Canal } from "../avisos/canal";
import type { RegistroIdempotencia } from "../datos/avisos";
import { Bandeja } from "../datos/bandeja";
import { horaCorta } from "../dominio/fechas";
import { textoFicha } from "./ficha_texto";

/** El cron corre cada hora en punto: entran las citas que empiezan entre 30 y 90 minutos después. */
const DESDE_MS = 30 * 60_000;
const HASTA_MS = 90 * 60_000;

const MODALIDAD: Record<string, string> = { videollamada: "por videollamada", presencial_villagarzon: "en Villagarzón", presencial_mocoa: "en Mocoa" };

export async function prepararReuniones(db: D1Database, canal: Canal, registro: RegistroIdempotencia, ahora: Date, sitio: string): Promise<number> {
  const { results } = await db
    .prepare("SELECT id, lead_id, inicio, modalidad FROM citas WHERE estado = 'agendada' AND inicio > ? AND inicio <= ? ORDER BY inicio")
    .bind(new Date(ahora.getTime() + DESDE_MS).toISOString(), new Date(ahora.getTime() + HASTA_MS).toISOString())
    .all<{ id: string; lead_id: string; inicio: string; modalidad: string }>();
  let enviadas = 0;
  const bandeja = new Bandeja(db);
  for (const cita of results) {
    const clave = `prep:${cita.id}`;
    if (await registro.yaProcesado(clave)) continue;
    const ficha = await bandeja.ficha(cita.lead_id);
    const quien = ficha?.lead.nombre ?? cita.lead_id;
    const cabecera = `⏳ A las ${horaCorta(new Date(cita.inicio))} te reúnes con ${quien} ${MODALIDAD[cita.modalidad] ?? cita.modalidad.replace(/_/g, " ")}.`;
    await canal.enviar(ficha ? `${cabecera}\n\n${textoFicha(ficha, sitio, ahora)}` : cabecera);
    await registro.marcar(clave);
    enviadas++;
  }
  return enviadas;
}
