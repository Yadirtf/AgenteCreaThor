// Resumen diario al ingeniero por Telegram (7:00 a. m. hora de Colombia, desde el cron horario).
import { fraseModalidad } from "../dominio/modalidades";
import type { RegistroIdempotencia } from "../datos/avisos";
import { desdeBogota, enBogota, etiquetaEspacio, horaCorta } from "../dominio/fechas";
import type { Canal } from "./canal";

export const HORA_RESUMEN = 7;

export interface DatosResumen {
  nuevos: { nombre: string; canal: string }[];
  citasHoy: { inicio: Date; nombre: string; modalidad: string; notas?: string }[];
  /** Cotizaron y no han agendado. */
  sinAgendar: number;
  /** Pidieron hablar con el ingeniero. */
  escalados: number;
  panel: string;
}

export function textoResumen(d: DatosResumen, hoy: Date): string {
  const lineas = [`☀️ Buenos días. Así va CreaThor hoy, ${etiquetaEspacio(hoy).split(" · ")[0]}:`, ""];
  lineas.push(d.nuevos.length ? `🆕 ${d.nuevos.length} cliente${d.nuevos.length === 1 ? "" : "s"} nuevo${d.nuevos.length === 1 ? "" : "s"} en 24 h` : "🆕 Sin clientes nuevos en 24 h");
  for (const n of d.nuevos.slice(0, 5)) lineas.push(`   • ${n.nombre} (${n.canal})`);
  lineas.push(d.citasHoy.length ? `📅 ${d.citasHoy.length} reunión${d.citasHoy.length === 1 ? "" : "es"} hoy` : "📅 Sin reuniones hoy");
  for (const c of d.citasHoy) lineas.push(`   • ${horaCorta(c.inicio)} · ${c.nombre} · ${fraseModalidad(c.modalidad, c.notas)}`);
  if (d.sinAgendar) lineas.push(`💰 ${d.sinAgendar} cotizado${d.sinAgendar === 1 ? "" : "s"} sin agendar: buen momento para escribirles`);
  if (d.escalados) lineas.push(`🙋 ${d.escalados} esperando que les escribas personalmente`);
  lineas.push("", `Abrir el panel: ${d.panel}`);
  return lineas.join("\n");
}

export async function leerResumen(db: D1Database, ahora: Date, panel: string): Promise<DatosResumen> {
  const p = enBogota(ahora);
  const inicioDia = desdeBogota(p.anio, p.mes, p.dia);
  const finDia = new Date(inicioDia.getTime() + 86_400_000);
  const [nuevos, citas, embudo] = await db.batch([
    db.prepare("SELECT nombre, canal FROM leads WHERE creado_en >= ? ORDER BY creado_en DESC").bind(new Date(ahora.getTime() - 86_400_000).toISOString()),
    db
      .prepare("SELECT c.inicio, c.modalidad, c.notas, COALESCE(l.nombre, c.lead_id) AS nombre FROM citas c LEFT JOIN leads l ON l.id = c.lead_id WHERE c.estado = 'agendada' AND c.inicio >= ? AND c.inicio < ? ORDER BY c.inicio")
      .bind(inicioDia.toISOString(), finDia.toISOString()),
    db.prepare("SELECT etapa, COUNT(*) AS n FROM leads WHERE etapa IN ('cotizado', 'escalado') GROUP BY etapa"),
  ]);
  const cuenta = (etapa: string) => ((embudo?.results ?? []) as { etapa: string; n: number }[]).find((r) => r.etapa === etapa)?.n ?? 0;
  return {
    nuevos: (nuevos?.results ?? []) as { nombre: string; canal: string }[],
    citasHoy: ((citas?.results ?? []) as { inicio: string; nombre: string; modalidad: string; notas: string }[]).map((c) => ({ ...c, inicio: new Date(c.inicio) })),
    sinAgendar: cuenta("cotizado"),
    escalados: cuenta("escalado"),
    panel,
  };
}

/** Envía el resumen una sola vez al día, en la hora indicada (los reintentos no lo duplican). */
export async function enviarResumen(db: D1Database, canal: Canal, registro: RegistroIdempotencia, ahora: Date, panel: string): Promise<boolean> {
  const p = enBogota(ahora);
  if (p.hora !== HORA_RESUMEN) return false;
  const clave = `resumen:${p.anio}-${p.mes}-${p.dia}`;
  if (await registro.yaProcesado(clave)) return false;
  await canal.enviar(textoResumen(await leerResumen(db, ahora, panel), ahora));
  await registro.marcar(clave);
  return true;
}
