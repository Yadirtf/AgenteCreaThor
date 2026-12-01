// Idempotencia de avisos y agenda de seguimientos (antes en Redis).

export class RegistroIdempotencia {
  constructor(private readonly db: D1Database) {}

  async yaProcesado(eventoId: string): Promise<boolean> {
    return (await this.db.prepare("SELECT 1 FROM eventos_procesados WHERE id = ?").bind(eventoId).first()) !== null;
  }

  async marcar(eventoId: string): Promise<void> {
    await this.db.prepare("INSERT OR IGNORE INTO eventos_procesados (id, procesado_en) VALUES (?, ?)").bind(eventoId, Date.now()).run();
  }
}

export interface Pendiente {
  lead_id: string;
  datos: Record<string, unknown>;
  intento: number;
}

export class AgendaSeguimientos {
  constructor(private readonly db: D1Database) {}

  async programar(leadId: string, venceEn: number, datos: Record<string, unknown>, intento: number): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO seguimientos (lead_id, vence_en, datos, intento) VALUES (?, ?, ?, ?) ON CONFLICT (lead_id) DO UPDATE SET vence_en = excluded.vence_en, datos = excluded.datos, intento = excluded.intento",
      )
      .bind(leadId, venceEn, JSON.stringify(datos), intento)
      .run();
  }

  async cancelar(leadId: string): Promise<void> {
    await this.db.prepare("DELETE FROM seguimientos WHERE lead_id = ?").bind(leadId).run();
  }

  /** Reclama los vencidos: DELETE … RETURNING garantiza que dos ejecuciones no envíen el mismo. */
  async reclamarVencidos(ahora: number): Promise<Pendiente[]> {
    const { results } = await this.db
      .prepare("DELETE FROM seguimientos WHERE vence_en <= ? RETURNING lead_id, datos, intento")
      .bind(ahora)
      .all<{ lead_id: string; datos: string; intento: number }>();
    return results.map((f) => ({ lead_id: f.lead_id, datos: JSON.parse(f.datos) as Record<string, unknown>, intento: f.intento }));
  }
}

/** Contador por ventana (límite por IP, tope diario del LLM). Un solo UPSERT atómico. */
export class Contadores {
  constructor(private readonly db: D1Database) {}

  async incrementar(clave: string, venceEn: number): Promise<number> {
    const f = await this.db
      .prepare("INSERT INTO contadores (clave, cuenta, vence) VALUES (?, 1, ?) ON CONFLICT (clave) DO UPDATE SET cuenta = cuenta + 1 RETURNING cuenta")
      .bind(clave, venceEn)
      .first<{ cuenta: number }>();
    return f?.cuenta ?? 1;
  }
}

/** Limpieza diaria: datos de control vencidos y conversaciones de más de 30 días. */
export async function limpiar(db: D1Database, ahora: number): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM contadores WHERE vence < ?").bind(ahora),
    db.prepare("DELETE FROM eventos_procesados WHERE procesado_en < ?").bind(ahora - 7 * 86_400_000),
    db.prepare("DELETE FROM sesiones WHERE actualizada < ?").bind(ahora - 30 * 86_400_000),
  ]);
}
