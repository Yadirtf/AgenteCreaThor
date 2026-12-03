// Propuestas formales en D1.
import type { DatosPropuesta, EstadoPropuesta, Propuesta } from "../dominio/propuesta";
import { semanasTotales } from "../dominio/propuesta";
import { idCorto, tokenSeguro } from "../dominio/texto";

type Fila = Omit<Propuesta, "alcance" | "hitos"> & { alcance: string; hitos: string };

const aPropuesta = (f: Fila): Propuesta => ({ ...f, alcance: JSON.parse(f.alcance) as string[], hitos: JSON.parse(f.hitos) as Propuesta["hitos"] });

export class RepositorioPropuestas {
  constructor(
    private readonly db: D1Database,
    private readonly reloj: () => Date = () => new Date(),
  ) {}

  async crear(leadId: string, d: DatosPropuesta): Promise<Propuesta> {
    const p: Propuesta = {
      ...d,
      id: idCorto("P"),
      lead_id: leadId,
      enlace: tokenSeguro(),
      semanas: semanasTotales(d.hitos),
      estado: "borrador",
      creada_en: this.reloj().toISOString(),
      enviada_en: null,
      vista_en: null,
      respondida_en: null,
    };
    await this.db
      .prepare(
        `INSERT INTO propuestas (id, lead_id, enlace, titulo, resumen, alcance, hitos, valor_cop, semanas, validez_dias, condiciones, estado, creada_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(p.id, p.lead_id, p.enlace, p.titulo, p.resumen, JSON.stringify(p.alcance), JSON.stringify(p.hitos), p.valor_cop, p.semanas, p.validez_dias, p.condiciones, p.estado, p.creada_en)
      .run();
    return p;
  }

  /** Solo se edita lo que el cliente aún no respondió. */
  async actualizar(id: string, d: DatosPropuesta): Promise<Propuesta | null> {
    const f = await this.db
      .prepare(
        `UPDATE propuestas SET titulo = ?, resumen = ?, alcance = ?, hitos = ?, valor_cop = ?, semanas = ?, validez_dias = ?, condiciones = ?
         WHERE id = ? AND estado IN ('borrador', 'enviada') RETURNING *`,
      )
      .bind(d.titulo, d.resumen, JSON.stringify(d.alcance), JSON.stringify(d.hitos), d.valor_cop, semanasTotales(d.hitos), d.validez_dias, d.condiciones, id)
      .first<Fila>();
    return f ? aPropuesta(f) : null;
  }

  async deLead(leadId: string): Promise<Propuesta[]> {
    const { results } = await this.db.prepare("SELECT * FROM propuestas WHERE lead_id = ? ORDER BY creada_en DESC").bind(leadId).all<Fila>();
    return results.map(aPropuesta);
  }

  async obtener(id: string): Promise<Propuesta | null> {
    const f = await this.db.prepare("SELECT * FROM propuestas WHERE id = ?").bind(id).first<Fila>();
    return f ? aPropuesta(f) : null;
  }

  async porEnlace(token: string): Promise<Propuesta | null> {
    if (!/^[0-9a-f]{32}$/.test(token)) return null;
    const f = await this.db.prepare("SELECT * FROM propuestas WHERE enlace = ?").bind(token).first<Fila>();
    return f ? aPropuesta(f) : null;
  }

  async enviar(id: string): Promise<Propuesta | null> {
    return this.cambiar("UPDATE propuestas SET estado = 'enviada', enviada_en = COALESCE(enviada_en, ?) WHERE id = ? AND estado IN ('borrador', 'enviada') RETURNING *", id);
  }

  /** Primera vez que el cliente la abre (no cuenta si aún es borrador: eres tú revisándola). */
  async marcarVista(id: string): Promise<void> {
    await this.db.prepare("UPDATE propuestas SET vista_en = ? WHERE id = ? AND vista_en IS NULL AND estado != 'borrador'").bind(this.reloj().toISOString(), id).run();
  }

  async responder(id: string, estado: Extract<EstadoPropuesta, "aceptada" | "rechazada">): Promise<Propuesta | null> {
    const sql = estado === "aceptada"
      ? "UPDATE propuestas SET estado = 'aceptada', respondida_en = ? WHERE id = ? AND estado = 'enviada' RETURNING *"
      : "UPDATE propuestas SET estado = 'rechazada', respondida_en = ? WHERE id = ? AND estado = 'enviada' RETURNING *";
    return this.cambiar(sql, id);
  }

  async borrar(id: string): Promise<void> {
    await this.db.prepare("DELETE FROM propuestas WHERE id = ? AND estado = 'borrador'").bind(id).run();
  }

  /** Ejecuta un UPDATE … RETURNING con (fecha, id). */
  private async cambiar(sql: string, id: string): Promise<Propuesta | null> {
    const f = await this.db.prepare(sql).bind(this.reloj().toISOString(), id).first<Fila>();
    return f ? aPropuesta(f) : null;
  }
}
