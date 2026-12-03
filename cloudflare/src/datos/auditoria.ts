// Quién hizo qué con los datos personales: exportaciones y borrados (Ley 1581).

export type Accion = "exportar_clientes" | "borrar_cliente";

export interface Registro {
  accion: Accion;
  detalle: string;
  en: string;
}

/** Se conserva un año: suficiente para responder una consulta de un titular. */
const CONSERVAR_MS = 365 * 86_400_000;

export class Auditoria {
  constructor(private readonly db: D1Database) {}

  async registrar(accion: Accion, detalle: string, ahora = new Date()): Promise<void> {
    await this.db
      .prepare("INSERT INTO auditoria (id, accion, detalle, en) VALUES (?, ?, ?, ?)")
      .bind(crypto.randomUUID(), accion, detalle.slice(0, 300), ahora.toISOString())
      .run();
  }

  async recientes(limite = 8): Promise<Registro[]> {
    const { results } = await this.db.prepare("SELECT accion, detalle, en FROM auditoria ORDER BY en DESC LIMIT ?").bind(limite).all<Registro>();
    return results;
  }

  async limpiar(ahora = Date.now()): Promise<void> {
    await this.db.prepare("DELETE FROM auditoria WHERE en < ?").bind(new Date(ahora - CONSERVAR_MS).toISOString()).run();
  }
}
