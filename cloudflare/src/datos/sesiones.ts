// Conversaciones del chat guardadas en D1 (antes en memoria del gateway).
import type { Sesion } from "../chat/sesion";

const CADUCIDAD_MS = 6 * 3600 * 1000;

export class RepositorioSesiones {
  constructor(private readonly db: D1Database) {}

  /** La sesión guardada si existe y no caducó; si no, ``null``. */
  async obtener(id: string, ahora = Date.now()): Promise<Sesion | null> {
    const f = await this.db.prepare("SELECT datos, actualizada FROM sesiones WHERE id = ?").bind(id).first<{ datos: string; actualizada: number }>();
    if (!f || f.actualizada < ahora - CADUCIDAD_MS) return null;
    return JSON.parse(f.datos) as Sesion;
  }

  async guardar(s: Sesion, ahora = Date.now()): Promise<void> {
    await this.db
      .prepare("INSERT INTO sesiones (id, datos, actualizada) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos, actualizada = excluded.actualizada")
      .bind(s.id, JSON.stringify(s), ahora)
      .run();
  }
}
