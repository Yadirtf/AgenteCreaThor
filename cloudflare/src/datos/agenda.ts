// Horario y bloqueos de la agenda en D1.
import { HORARIO_POR_DEFECTO, type Bloqueo, type Disponibilidad, type Horario } from "../dominio/agenda";

const HORARIO_PERSONALIZADO = "horario_personalizado";

export class RepositorioAgenda {
  constructor(private readonly db: D1Database) {}

  async disponibilidad(ahora = new Date()): Promise<Disponibilidad> {
    const [filas, marca, bloqueos] = await this.db.batch([
      this.db.prepare("SELECT dia_semana, hora FROM horario ORDER BY dia_semana, hora"),
      this.db.prepare("SELECT valor FROM ajustes WHERE clave = ?").bind(HORARIO_PERSONALIZADO),
      this.db.prepare("SELECT * FROM bloqueos WHERE hasta > ? ORDER BY desde").bind(ahora.toISOString()),
    ]);
    const personalizado = ((marca?.results ?? []).length ?? 0) > 0;
    const horario: Horario = {};
    for (const f of (filas?.results ?? []) as { dia_semana: number; hora: number }[]) (horario[f.dia_semana] ??= []).push(f.hora);
    return {
      horario: personalizado ? horario : HORARIO_POR_DEFECTO,
      bloqueos: ((bloqueos?.results ?? []) as { id: string; desde: string; hasta: string; motivo: string }[]).map((b) => ({
        ...b,
        desde: new Date(b.desde),
        hasta: new Date(b.hasta),
      })),
    };
  }

  /** Reemplaza el horario completo en una transacción. */
  async guardarHorario(horario: Horario): Promise<void> {
    const inserciones = Object.entries(horario).flatMap(([dia, horas]) =>
      horas.map((h) => this.db.prepare("INSERT INTO horario (dia_semana, hora) VALUES (?, ?)").bind(Number(dia), h)),
    );
    await this.db.batch([
      this.db.prepare("DELETE FROM horario"),
      ...inserciones,
      this.db.prepare("INSERT INTO ajustes (clave, valor) VALUES (?, '1') ON CONFLICT (clave) DO NOTHING").bind(HORARIO_PERSONALIZADO),
    ]);
  }

  async agregarBloqueo(b: Bloqueo): Promise<void> {
    await this.db
      .prepare("INSERT INTO bloqueos (id, desde, hasta, motivo) VALUES (?, ?, ?, ?)")
      .bind(b.id, b.desde.toISOString(), b.hasta.toISOString(), b.motivo.slice(0, 120))
      .run();
  }

  async quitarBloqueo(id: string): Promise<void> {
    await this.db.prepare("DELETE FROM bloqueos WHERE id = ?").bind(id).run();
  }
}
