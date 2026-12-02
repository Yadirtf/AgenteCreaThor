// D1 en memoria sobre node:sqlite con las migraciones reales: prueba el SQL de verdad.
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

type Valor = string | number | null;

class Sentencia {
  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
    readonly params: Valor[] = [],
  ) {}
  bind(...valores: unknown[]): Sentencia {
    return new Sentencia(this.db, this.sql, valores.map((v) => (typeof v === "boolean" ? Number(v) : (v as Valor))));
  }
  async first<T>(): Promise<T | null> {
    return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }
  async all<T>(): Promise<{ results: T[]; meta: Record<string, unknown> }> {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[], meta: {} };
  }
  async run(): Promise<{ meta: { changes: number } }> {
    const r = this.db.prepare(this.sql).run(...this.params);
    return { meta: { changes: Number(r.changes) } };
  }
}

export function crearD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const archivo of readdirSync(dir).sort()) db.exec(readFileSync(new URL(archivo, dir), "utf8"));
  const d1 = {
    prepare: (sql: string) => new Sentencia(db, sql),
    async batch(sentencias: Sentencia[]) {
      db.exec("BEGIN");
      try {
        const r = [];
        for (const s of sentencias) r.push(/^\s*(SELECT|.*RETURNING)/is.test(s.sql) ? await s.all() : { results: [], ...(await s.run()) });
        db.exec("COMMIT");
        return r;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    exec: async (sql: string) => db.exec(sql),
  };
  return d1 as unknown as D1Database;
}
