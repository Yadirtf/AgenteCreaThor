// Casos de éxito del portafolio (se editan en el panel; el sitio muestra solo los publicados).

export interface Caso {
  id: string;
  titulo: string;
  sector: string;
  problema: string;
  solucion: string;
  resultado: string;
  /** Enlace opcional al proyecto (solo https). */
  enlace: string;
  publicado: boolean;
}

type Fila = Omit<Caso, "publicado"> & { publicado: number };

export class RepositorioPortafolio {
  constructor(private readonly db: D1Database) {}

  async todos(soloPublicados = false): Promise<Caso[]> {
    const { results } = await this.db
      .prepare(`SELECT * FROM portafolio ${soloPublicados ? "WHERE publicado = 1" : ""} ORDER BY orden`)
      .all<Fila>();
    return results.map((f) => ({ id: f.id, titulo: f.titulo, sector: f.sector, problema: f.problema, solucion: f.solucion, resultado: f.resultado, enlace: f.enlace, publicado: f.publicado === 1 }));
  }

  async guardarTodos(casos: Caso[]): Promise<void> {
    await this.db.batch([
      this.db.prepare("DELETE FROM portafolio"),
      ...casos.map((c, i) =>
        this.db
          .prepare("INSERT INTO portafolio (id, titulo, sector, problema, solucion, resultado, enlace, publicado, orden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(c.id, c.titulo, c.sector, c.problema, c.solucion, c.resultado, c.enlace, c.publicado ? 1 : 0, i),
      ),
    ]);
  }
}

export function validarCaso(c: Record<string, unknown>): Caso | string {
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const titulo = texto(c.titulo, 90);
  if (!titulo) return "Falta el título";
  const enlace = texto(c.enlace, 300);
  if (enlace) {
    try {
      if (new URL(enlace).protocol !== "https:") return "El enlace debe empezar por https://";
    } catch {
      return "El enlace no es válido";
    }
  }
  const id = texto(c.id, 64);
  return {
    id: /^[A-Za-z0-9-]{8,64}$/.test(id) ? id : crypto.randomUUID(),
    titulo,
    sector: texto(c.sector, 60),
    problema: texto(c.problema, 500),
    solucion: texto(c.solucion, 500),
    resultado: texto(c.resultado, 300),
    enlace,
    publicado: c.publicado === true,
  };
}
