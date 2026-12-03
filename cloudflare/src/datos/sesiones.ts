// Conversaciones del chat guardadas en D1 (antes en memoria del gateway).
import { prefijoSesion, type Sesion } from "../chat/sesion";

export interface Contacto {
  canal: string;
  /** Chat de Telegram o número de WhatsApp («» en la web). */
  contacto: string;
}

const CADUCIDAD_MS = 6 * 3600 * 1000;
/** Una conversación que atiendes tú no caduca a las 6 horas: espera tu respuesta una semana. */
const CADUCIDAD_ATENDIDA_MS = 7 * 86_400_000;

export class RepositorioSesiones {
  constructor(private readonly db: D1Database) {}

  /** La sesión guardada si existe y no caducó; si no, ``null``. */
  async obtener(id: string, ahora = Date.now()): Promise<Sesion | null> {
    const f = await this.db.prepare("SELECT datos, actualizada FROM sesiones WHERE id = ?").bind(id).first<{ datos: string; actualizada: number }>();
    if (!f || f.actualizada < ahora - CADUCIDAD_ATENDIDA_MS) return null;
    const s = JSON.parse(f.datos) as Sesion;
    return s.atendida || f.actualizada >= ahora - CADUCIDAD_MS ? s : null;
  }

  /** La conversación más reciente de un lead (por el prefijo de su id). */
  async deLead(lead: string, ahora = Date.now()): Promise<Sesion | null> {
    const prefijo = prefijoSesion(lead);
    const f = await this.db
      .prepare("SELECT id FROM sesiones WHERE id >= ? AND id < ? ORDER BY actualizada DESC LIMIT 1")
      .bind(prefijo, `${prefijo}~`)
      .first<{ id: string }>();
    return f ? this.obtener(f.id, ahora) : null;
  }

  /** Por dónde escribirle a un lead, aunque su conversación ya haya caducado. */
  async contactoDe(lead: string): Promise<Contacto | null> {
    const prefijo = prefijoSesion(lead);
    const f = await this.db
      .prepare("SELECT datos FROM sesiones WHERE id >= ? AND id < ? ORDER BY actualizada DESC LIMIT 1")
      .bind(prefijo, `${prefijo}~`)
      .first<{ datos: string }>();
    if (!f) return null;
    const d = (JSON.parse(f.datos) as Sesion).datos;
    const texto = (v: unknown) => (typeof v === "string" ? v : "");
    return { canal: texto(d.canal), contacto: texto(d.contacto) };
  }

  async guardar(s: Sesion, ahora = Date.now()): Promise<void> {
    await this.db
      .prepare("INSERT INTO sesiones (id, datos, actualizada) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos, actualizada = excluded.actualizada")
      .bind(s.id, JSON.stringify(s), ahora)
      .run();
  }
}
