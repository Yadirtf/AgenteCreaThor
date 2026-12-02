// Catálogo en D1. Mientras la tabla esté vacía, manda servicios.yaml (la semilla).
import { CATALOGO_YAML, Catalogo, type Servicio } from "../dominio/catalogo";

export interface ServicioEditable extends Servicio {
  activo: boolean;
  orden: number;
}

interface Fila extends Omit<Servicio, "casos_de_uso"> {
  casos_de_uso: string;
  activo: number;
  orden: number;
}

const aServicio = (f: Fila): ServicioEditable => ({
  ...f,
  casos_de_uso: JSON.parse(f.casos_de_uso) as string[],
  activo: f.activo === 1,
});

export class RepositorioServicios {
  constructor(private readonly db: D1Database) {}

  /** Todos (activos e inactivos) para el panel; si no hay nada guardado, la semilla YAML. */
  async todos(): Promise<ServicioEditable[]> {
    const { results } = await this.db.prepare("SELECT * FROM servicios ORDER BY orden, nombre").all<Fila>();
    return results.length ? results.map(aServicio) : CATALOGO_YAML.map((s, i) => ({ ...s, activo: true, orden: i }));
  }

  /** Solo lo que la asesora puede ofrecer. */
  async catalogo(): Promise<Catalogo> {
    return new Catalogo((await this.todos()).filter((s) => s.activo));
  }

  /** Guarda el catálogo completo en una transacción (la primera vez, copia también la semilla). */
  async guardarTodos(servicios: ServicioEditable[]): Promise<void> {
    await this.db.batch([
      this.db.prepare("DELETE FROM servicios"),
      ...servicios.map((s, i) =>
        this.db
          .prepare(
            `INSERT INTO servicios (id, nombre, descripcion, categoria, precio_base_cop, semanas_estimadas, casos_de_uso, activo, orden)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(s.id, s.nombre, s.descripcion, s.categoria, s.precio_base_cop, s.semanas_estimadas, JSON.stringify(s.casos_de_uso), s.activo ? 1 : 0, i),
      ),
    ]);
  }
}

/** Valida un servicio que llega del panel. Devuelve el servicio limpio o un mensaje de error. */
export function validarServicio(c: Record<string, unknown>): ServicioEditable | string {
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const id = texto(c.id, 40).toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)) return "El identificador solo admite minúsculas, números y guiones";
  const nombre = texto(c.nombre, 80);
  if (!nombre) return "Falta el nombre";
  const precio = Math.trunc(Number(c.precio_base_cop));
  if (!Number.isFinite(precio) || precio < 0 || precio > 10_000_000_000) return "Precio inválido";
  const semanas = Math.trunc(Number(c.semanas_estimadas));
  if (!Number.isFinite(semanas) || semanas < 1 || semanas > 104) return "Semanas inválidas (1 a 104)";
  const casos = Array.isArray(c.casos_de_uso) ? c.casos_de_uso.map((x) => texto(x, 40)).filter(Boolean).slice(0, 30) : [];
  return {
    id,
    nombre,
    descripcion: texto(c.descripcion, 400),
    categoria: texto(c.categoria, 40) || "software",
    precio_base_cop: precio,
    semanas_estimadas: semanas,
    casos_de_uso: casos,
    activo: c.activo !== false,
    orden: 0,
  };
}
