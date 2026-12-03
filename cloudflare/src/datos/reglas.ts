// Ajustes de las reglas de precio hechos desde el panel (en la tabla «ajustes», sin migración).
import { REGLAS_PRECIO, calculadoraCon, type Calculadora } from "../dominio/cotizador";
import { aplicarCambios, type CambiosReglas } from "../dominio/reglas_editables";
import type { Regla } from "../motor/tipos";

const CLAVE = "reglas_precio";

export class RepositorioReglas {
  constructor(private readonly db: D1Database) {}

  async cambios(): Promise<CambiosReglas> {
    const f = await this.db.prepare("SELECT valor FROM ajustes WHERE clave = ?").bind(CLAVE).first<{ valor: string }>();
    return f ? (JSON.parse(f.valor) as CambiosReglas) : {};
  }

  async guardar(cambios: CambiosReglas): Promise<void> {
    await this.db
      .prepare("INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor")
      .bind(CLAVE, JSON.stringify(cambios))
      .run();
  }

  async vigentes(): Promise<Regla[]> {
    return aplicarCambios(REGLAS_PRECIO, await this.cambios());
  }

  async calculadora(): Promise<Calculadora> {
    return calculadoraCon(await this.vigentes());
  }
}
