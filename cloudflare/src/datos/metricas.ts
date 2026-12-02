// Tablero del panel: contadores diarios y consultas agregadas sobre leads y cotizaciones.
import { enBogota } from "../dominio/fechas";

const dos = (n: number) => String(n).padStart(2, "0");
export const diaBogota = (d: Date) => {
  const p = enBogota(d);
  return `${p.anio}-${dos(p.mes)}-${dos(p.dia)}`;
};

/** Suma 1 al contador del día (un UPSERT atómico). */
export async function contar(db: D1Database, clave: string, ahora = new Date()): Promise<void> {
  await db
    .prepare("INSERT INTO metricas_diarias (dia, clave, valor) VALUES (?, ?, 1) ON CONFLICT (dia, clave) DO UPDATE SET valor = valor + 1")
    .bind(diaBogota(ahora), clave)
    .run();
}

export interface Tablero {
  dias: number;
  serie: { dia: string; conversaciones: number; clientes: number }[];
  totales: { conversaciones: number; mensajes: number; clientes: number; cotizaciones: number; valor_cotizado: number; ganados: number; valor_ganado: number };
  embudo: Record<string, number>;
  canales: Record<string, number>;
  servicios: { servicio: string; cotizaciones: number; valor: number }[];
}

type Filas<T> = { results?: T[] } | undefined;
const filas = <T>(r: unknown) => ((r as Filas<T>)?.results ?? []) as T[];

export async function tablero(db: D1Database, dias: number, ahora = new Date()): Promise<Tablero> {
  const desde = new Date(ahora.getTime() - (dias - 1) * 86_400_000);
  const diaDesde = diaBogota(desde);
  const inicio = new Date(`${diaDesde}T00:00:00-05:00`).toISOString();
  const [metricas, leadsDia, embudo, canales, servicios, ganados] = await db.batch([
    db.prepare("SELECT dia, clave, valor FROM metricas_diarias WHERE dia >= ?").bind(diaDesde),
    // creado_en está en UTC: se pasa a Bogotá restando 5 horas antes de cortar el día.
    db.prepare("SELECT substr(datetime(creado_en, '-5 hours'), 1, 10) AS dia, COUNT(*) AS n FROM leads WHERE creado_en >= ? GROUP BY dia").bind(inicio),
    db.prepare("SELECT etapa, COUNT(*) AS n FROM leads WHERE creado_en >= ? GROUP BY etapa").bind(inicio),
    db.prepare("SELECT canal, COUNT(*) AS n FROM leads WHERE creado_en >= ? GROUP BY canal").bind(inicio),
    db.prepare(
      "SELECT COALESCE(NULLIF(servicio_nombre, ''), servicio_id) AS servicio, COUNT(*) AS cotizaciones, SUM(precio_min_cop) AS valor FROM cotizaciones WHERE creada_en >= ? GROUP BY servicio ORDER BY cotizaciones DESC LIMIT 6",
    ).bind(inicio),
    db.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(json_extract(ultima_cotizacion, '$.precio_min_cop')), 0) AS valor FROM leads WHERE etapa = 'ganado' AND actualizado_en >= ?",
    ).bind(inicio),
  ]);

  const porDia = new Map<string, { conversaciones: number; clientes: number }>();
  for (let i = 0; i < dias; i++) porDia.set(diaBogota(new Date(desde.getTime() + i * 86_400_000)), { conversaciones: 0, clientes: 0 });
  let mensajes = 0;
  for (const m of filas<{ dia: string; clave: string; valor: number }>(metricas)) {
    const dia = porDia.get(m.dia);
    if (dia && m.clave.startsWith("conversaciones:")) dia.conversaciones += m.valor;
    else if (m.clave.startsWith("mensajes:")) mensajes += m.valor;
  }
  for (const l of filas<{ dia: string; n: number }>(leadsDia)) {
    const dia = porDia.get(l.dia);
    if (dia) dia.clientes += l.n;
  }

  const lista = filas<{ servicio: string; cotizaciones: number; valor: number }>(servicios);
  const g = filas<{ n: number; valor: number }>(ganados)[0] ?? { n: 0, valor: 0 };
  const serie = [...porDia].map(([dia, v]) => ({ dia, ...v }));
  return {
    dias,
    serie,
    totales: {
      conversaciones: serie.reduce((t, d) => t + d.conversaciones, 0),
      mensajes,
      clientes: serie.reduce((t, d) => t + d.clientes, 0),
      cotizaciones: lista.reduce((t, s) => t + s.cotizaciones, 0),
      valor_cotizado: lista.reduce((t, s) => t + (s.valor ?? 0), 0),
      ganados: g.n,
      valor_ganado: g.valor,
    },
    embudo: Object.fromEntries(filas<{ etapa: string; n: number }>(embudo).map((e) => [e.etapa, e.n])),
    canales: Object.fromEntries(filas<{ canal: string; n: number }>(canales).map((c) => [c.canal, c.n])),
    servicios: lista,
  };
}
