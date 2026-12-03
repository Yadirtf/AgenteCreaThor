// Proyectos en curso en D1.
import type { Propuesta } from "../dominio/propuesta";
import type { EstadoProyecto, Proyecto } from "../dominio/proyecto";
import { idCorto, tokenSeguro } from "../dominio/texto";

type Fila = Omit<Proyecto, "hitos" | "novedades"> & { hitos: string; novedades: string };
const aProyecto = (f: Fila): Proyecto => ({ ...f, hitos: JSON.parse(f.hitos) as Proyecto["hitos"], novedades: JSON.parse(f.novedades) as Proyecto["novedades"] });

export interface ResumenProyecto extends Proyecto {
  cliente: string;
  /** Solicitudes de soporte sin resolver. */
  soporte_abiertas: number;
}

export class RepositorioProyectos {
  constructor(
    private readonly db: D1Database,
    private readonly reloj: () => Date = () => new Date(),
  ) {}

  /** Un proyecto nuevo con los hitos de la propuesta aceptada (idempotente por propuesta). */
  async desdePropuesta(p: Propuesta, nombre = p.titulo): Promise<Proyecto> {
    const existente = await this.db.prepare("SELECT * FROM proyectos WHERE propuesta_id = ?").bind(p.id).first<Fila>();
    if (existente) return aProyecto(existente);
    const ahora = this.reloj().toISOString();
    const nuevo: Proyecto = {
      id: idCorto("PR"),
      lead_id: p.lead_id,
      propuesta_id: p.id,
      enlace: tokenSeguro(),
      nombre,
      estado: "activo",
      hitos: p.hitos.map((h, i) => ({ nombre: h.nombre, estado: i === 0 ? "en_curso" : "pendiente" })),
      novedades: [{ texto: "¡Arrancamos! Aquí verás el avance de tu proyecto en cada etapa.", en: ahora }],
      creado_en: ahora,
      actualizado_en: ahora,
    };
    await this.db
      .prepare("INSERT INTO proyectos (id, lead_id, propuesta_id, enlace, nombre, estado, hitos, novedades, creado_en, actualizado_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(nuevo.id, nuevo.lead_id, nuevo.propuesta_id, nuevo.enlace, nuevo.nombre, nuevo.estado, JSON.stringify(nuevo.hitos), JSON.stringify(nuevo.novedades), nuevo.creado_en, nuevo.actualizado_en)
      .run();
    return nuevo;
  }

  async todos(): Promise<ResumenProyecto[]> {
    const { results } = await this.db
      .prepare(
        `SELECT p.*, COALESCE(l.nombre, '') AS cliente,
                (SELECT COUNT(*) FROM solicitudes s WHERE s.proyecto_id = p.id AND s.estado <> 'resuelta') AS soporte_abiertas
         FROM proyectos p LEFT JOIN leads l ON l.id = p.lead_id
         ORDER BY CASE p.estado WHEN 'activo' THEN 0 WHEN 'pausado' THEN 1 ELSE 2 END, p.actualizado_en DESC LIMIT 200`,
      )
      .all<Fila & { cliente: string; soporte_abiertas: number }>();
    return results.map((f) => ({ ...aProyecto(f), cliente: f.cliente, soporte_abiertas: f.soporte_abiertas }));
  }

  async obtener(id: string): Promise<Proyecto | null> {
    const f = await this.db.prepare("SELECT * FROM proyectos WHERE id = ?").bind(id).first<Fila>();
    return f ? aProyecto(f) : null;
  }

  async porEnlace(token: string): Promise<Proyecto | null> {
    if (!/^[0-9a-f]{32}$/.test(token)) return null;
    const f = await this.db.prepare("SELECT * FROM proyectos WHERE enlace = ?").bind(token).first<Fila>();
    return f ? aProyecto(f) : null;
  }

  async guardar(p: Pick<Proyecto, "id" | "nombre" | "estado" | "hitos" | "novedades">): Promise<Proyecto | null> {
    const f = await this.db
      .prepare("UPDATE proyectos SET nombre = ?, estado = ?, hitos = ?, novedades = ?, actualizado_en = ? WHERE id = ? RETURNING *")
      .bind(p.nombre, p.estado as EstadoProyecto, JSON.stringify(p.hitos), JSON.stringify(p.novedades), this.reloj().toISOString(), p.id)
      .first<Fila>();
    return f ? aProyecto(f) : null;
  }
}
