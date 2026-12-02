// Enrutador mínimo: método + patrón con parámetros («/api/admin/leads/:id»).
import type { Env } from "../entorno";

export interface Contexto {
  req: Request;
  env: Env;
  ctx: ExecutionContext;
  url: URL;
  params: Record<string, string>;
}

export type Manejador = (c: Contexto) => Response | Promise<Response>;

interface Ruta {
  metodo: string;
  patron: RegExp;
  manejar: Manejador;
}

/** «/c/:token/:archivo» → /^\/c\/(?<token>[^/]+)\/(?<archivo>[^/]+)$/ */
function compilar(patron: string): RegExp {
  const cuerpo = patron
    .split("/")
    .map((parte) => (parte.startsWith(":") ? `(?<${parte.slice(1)}>[^/]+)` : parte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("\\/");
  return new RegExp(`^${cuerpo}$`);
}

export class Rutas {
  private readonly rutas: Ruta[] = [];

  agregar(metodo: string, patron: string, manejar: Manejador): this {
    this.rutas.push({ metodo, patron: compilar(patron), manejar });
    return this;
  }

  /** La respuesta de la primera ruta que coincide, o null si ninguna aplica. */
  async resolver(req: Request, env: Env, ctx: ExecutionContext): Promise<Response | null> {
    const url = new URL(req.url);
    for (const r of this.rutas) {
      if (r.metodo !== req.method) continue;
      const m = r.patron.exec(url.pathname);
      if (m) return r.manejar({ req, env, ctx, url, params: { ...m.groups } });
    }
    return null;
  }
}
