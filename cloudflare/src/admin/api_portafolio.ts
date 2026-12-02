// API privada del panel: portafolio (casos de éxito).
import { RepositorioPortafolio, validarCaso, type Caso } from "../datos/portafolio";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const MAXIMO_CASOS = 24;

async function listar({ env }: Contexto): Promise<Response> {
  return json({ casos: await new RepositorioPortafolio(env.DB).todos() });
}

async function guardar({ env, req }: Contexto): Promise<Response> {
  const crudos = (await leerJson(req, 64_000))?.casos;
  if (!Array.isArray(crudos) || crudos.length > MAXIMO_CASOS) return json({ detail: "Lista de casos inválida" }, 422);
  const casos: Caso[] = [];
  for (const [i, c] of crudos.entries()) {
    const caso = validarCaso((c ?? {}) as Record<string, unknown>);
    if (typeof caso === "string") return json({ detail: `Caso ${i + 1}: ${caso}` }, 422);
    casos.push(caso);
  }
  await new RepositorioPortafolio(env.DB).guardarTodos(casos);
  return json({ casos });
}

export function rutasPortafolio(r: Rutas): Rutas {
  return r.agregar("GET", "/api/admin/portafolio", privado(listar)).agregar("PUT", "/api/admin/portafolio", privado(guardar));
}
