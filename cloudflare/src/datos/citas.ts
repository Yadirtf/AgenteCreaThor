// Repositorio de citas en D1. El índice único parcial impide la doble reserva.
import type { Modalidad } from "../dominio/agenda";

export interface Cita {
  id: string;
  lead_id: string;
  inicio: Date;
  modalidad: Modalidad;
  estado: "agendada" | "cancelada";
  notas: string;
}

export class HorarioOcupado extends Error {}

interface FilaCita {
  id: string;
  lead_id: string;
  inicio: string;
  modalidad: string;
  estado: string;
  notas: string;
}

const aCita = (f: FilaCita): Cita => ({
  id: f.id,
  lead_id: f.lead_id,
  inicio: new Date(f.inicio),
  modalidad: f.modalidad as Modalidad,
  estado: f.estado === "cancelada" ? "cancelada" : "agendada",
  notas: f.notas,
});

export class RepositorioCitas {
  constructor(private readonly db: D1Database) {}

  async reservar(c: Cita): Promise<void> {
    try {
      await this.db
        .prepare("INSERT INTO citas (id, lead_id, inicio, modalidad, estado, notas) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(c.id, c.lead_id, c.inicio.toISOString(), c.modalidad, c.estado, c.notas)
        .run();
    } catch (error) {
      if (String(error).includes("UNIQUE")) throw new HorarioOcupado(c.inicio.toISOString());
      throw error;
    }
  }

  async ocupados(desde: Date, hasta: Date): Promise<Date[]> {
    const { results } = await this.db
      .prepare("SELECT inicio FROM citas WHERE estado = 'agendada' AND inicio BETWEEN ? AND ?")
      .bind(desde.toISOString(), hasta.toISOString())
      .all<{ inicio: string }>();
    return results.map((f) => new Date(f.inicio));
  }

  async proximas(desde: Date, limite = 10): Promise<Cita[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM citas WHERE estado = 'agendada' AND inicio >= ? ORDER BY inicio LIMIT ?")
      .bind(desde.toISOString(), limite)
      .all<FilaCita>();
    return results.map(aCita);
  }
}
