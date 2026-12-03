// Solicitudes de soporte y reseñas en D1.
import type { EstadoSolicitud, Resena, Solicitud } from "../dominio/postventa";
import { idCorto } from "../dominio/texto";

type FilaSolicitud = Omit<Solicitud, "urgente"> & { urgente: number };
type FilaResena = Omit<Resena, "permite_publicar" | "publicada"> & { permite_publicar: number; publicada: number };

const aSolicitud = (f: FilaSolicitud): Solicitud => ({ ...f, urgente: f.urgente === 1 });
const aResena = (f: FilaResena): Resena => ({ ...f, permite_publicar: f.permite_publicar === 1, publicada: f.publicada === 1 });

export class RepositorioSoporte {
  constructor(private readonly db: D1Database) {}

  async crear(s: Pick<Solicitud, "proyecto_id" | "lead_id" | "tipo" | "texto" | "urgente">, ahora = new Date()): Promise<Solicitud> {
    const nueva: Solicitud = { ...s, id: idCorto("S"), estado: "abierta", respuesta: "", creada_en: ahora.toISOString(), actualizada_en: ahora.toISOString() };
    await this.db
      .prepare("INSERT INTO solicitudes (id, proyecto_id, lead_id, tipo, texto, urgente, estado, respuesta, creada_en, actualizada_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(nueva.id, nueva.proyecto_id, nueva.lead_id, nueva.tipo, nueva.texto, nueva.urgente ? 1 : 0, nueva.estado, "", nueva.creada_en, nueva.actualizada_en)
      .run();
    return nueva;
  }

  async deProyecto(proyectoId: string): Promise<Solicitud[]> {
    const { results } = await this.db.prepare("SELECT * FROM solicitudes WHERE proyecto_id = ? ORDER BY creada_en DESC LIMIT 50").bind(proyectoId).all<FilaSolicitud>();
    return results.map(aSolicitud);
  }

  async actualizar(id: string, estado: EstadoSolicitud, respuesta: string, ahora = new Date()): Promise<Solicitud | null> {
    const f = await this.db
      .prepare("UPDATE solicitudes SET estado = ?, respuesta = ?, actualizada_en = ? WHERE id = ? RETURNING *")
      .bind(estado, respuesta.trim().slice(0, 2000), ahora.toISOString(), id)
      .first<FilaSolicitud>();
    return f ? aSolicitud(f) : null;
  }
}

export class RepositorioResenas {
  constructor(private readonly db: D1Database) {}

  /** Una por proyecto: si el cliente la cambia, vuelve a quedar sin publicar hasta que la revises. */
  async guardar(r: Omit<Resena, "publicada" | "creada_en">, ahora = new Date()): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO resenas (proyecto_id, lead_id, estrellas, texto, autor, negocio, permite_publicar, publicada, creada_en) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT (proyecto_id) DO UPDATE SET estrellas = excluded.estrellas, texto = excluded.texto, autor = excluded.autor,
           negocio = excluded.negocio, permite_publicar = excluded.permite_publicar, publicada = 0, creada_en = excluded.creada_en`,
      )
      .bind(r.proyecto_id, r.lead_id, r.estrellas, r.texto, r.autor, r.negocio, r.permite_publicar ? 1 : 0, ahora.toISOString())
      .run();
  }

  async deProyecto(proyectoId: string): Promise<Resena | null> {
    const f = await this.db.prepare("SELECT * FROM resenas WHERE proyecto_id = ?").bind(proyectoId).first<FilaResena>();
    return f ? aResena(f) : null;
  }

  async todas(): Promise<(Resena & { proyecto: string })[]> {
    const { results } = await this.db
      .prepare("SELECT r.*, COALESCE(p.nombre, '') AS proyecto FROM resenas r LEFT JOIN proyectos p ON p.id = r.proyecto_id ORDER BY r.creada_en DESC LIMIT 200")
      .all<FilaResena & { proyecto: string }>();
    return results.map((f) => ({ ...aResena(f), proyecto: f.proyecto }));
  }

  /** Las que se ven en el sitio: el cliente dio permiso y tú las publicaste. */
  async publicas(limite = 6): Promise<Pick<Resena, "estrellas" | "texto" | "autor" | "negocio">[]> {
    const { results } = await this.db
      .prepare("SELECT estrellas, texto, autor, negocio FROM resenas WHERE publicada = 1 AND permite_publicar = 1 ORDER BY estrellas DESC, creada_en DESC LIMIT ?")
      .bind(limite)
      .all<Pick<Resena, "estrellas" | "texto" | "autor" | "negocio">>();
    return results;
  }

  /** Publicar exige el permiso del cliente. Devuelve false si no existe o no lo dio. */
  async publicar(proyectoId: string, publicada: boolean): Promise<boolean> {
    const r = await this.db
      .prepare("UPDATE resenas SET publicada = ? WHERE proyecto_id = ? AND (permite_publicar = 1 OR ? = 0)")
      .bind(publicada ? 1 : 0, proyectoId, publicada ? 1 : 0)
      .run();
    return (r.meta?.changes ?? 0) > 0;
  }
}
