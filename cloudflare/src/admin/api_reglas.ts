// API privada: reglas de precio (ver lo que hace cada una, ajustar sus números y probarlas).
import { RepositorioReglas } from "../datos/reglas";
import { RepositorioServicios } from "../datos/servicios";
import { REGLAS_PRECIO, calculadoraCon } from "../dominio/cotizador";
import { AJUSTABLES, ajustables, aplicarCambios, limpiarCambiosReglas } from "../dominio/reglas_editables";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import type { Condicion } from "../motor/tipos";
import { privado } from "./acceso";

const NOMBRES: Record<string, string> = {
  usuarios: "usuarios", pagos: "pagos en línea", integraciones: "integraciones", sedes: "sedes", idiomas: "idiomas",
  diseno_personalizado: "diseño personalizado", mantenimiento: "mantenimiento", urgencia: "urgencia",
  recargo_pct: "recargos", complejidad: "complejidad", categoria: "categoría", servicio_id: "servicio",
};
const OPS: Record<string, string> = { "==": "=", "!=": "≠", ">": ">", ">=": "≥", "<": "<", "<=": "≤", en: "en", contiene: "contiene", existe: "existe", no_existe: "no existe" };

const legible = (c: Condicion) => {
  const v = c.valor === true ? "sí" : c.valor === false ? "no" : Array.isArray(c.valor) ? c.valor.join(", ") : c.valor == null ? "" : String(c.valor);
  return `${NOMBRES[c.hecho] ?? c.hecho} ${OPS[c.op] ?? c.op} ${v}`.trim();
};

async function listar({ env }: Contexto): Promise<Response> {
  const cambios = await new RepositorioReglas(env.DB).cambios();
  return json({
    reglas: REGLAS_PRECIO.map((r) => {
      const c = cambios[r.id];
      const acciones = ajustables(r);
      return {
        id: r.id,
        explicacion: c?.explicacion ?? r.explicacion,
        original: r.explicacion,
        activa: c?.activa ?? true,
        condiciones: r.si.map(legible),
        ajustes: acciones.map((a, i) => ({ hecho: a.hecho, valor: c?.valores[i] ?? a.valor, original: a.valor, ...AJUSTABLES[a.hecho] })),
      };
    }),
  });
}

async function guardar({ env, req }: Contexto): Promise<Response> {
  const cambios = limpiarCambiosReglas(REGLAS_PRECIO, (await leerJson(req, 32_000))?.cambios);
  if (typeof cambios === "string") return json({ detail: cambios }, 422);
  await new RepositorioReglas(env.DB).guardar(cambios);
  return json({ ok: true });
}

/** Compara el precio con las reglas guardadas y con el borrador, sin guardar nada. */
async function probar({ env, req }: Contexto): Promise<Response> {
  const cuerpo = await leerJson(req, 32_000);
  const cambios = limpiarCambiosReglas(REGLAS_PRECIO, cuerpo?.cambios);
  if (typeof cambios === "string") return json({ detail: cambios }, 422);
  const servicio = (await new RepositorioServicios(env.DB).catalogo()).obtener(String(cuerpo?.servicio ?? ""));
  if (!servicio) return json({ detail: "Elige un servicio" }, 422);
  const requisitos = Object.fromEntries(Object.entries((cuerpo?.requisitos ?? {}) as Record<string, unknown>).map(([k, v]) => [k, String(v).slice(0, 12)]));
  const actual = await new RepositorioReglas(env.DB).calculadora();
  return json({
    actual: actual.estimar(servicio, requisitos),
    borrador: calculadoraCon(aplicarCambios(REGLAS_PRECIO, cambios)).estimar(servicio, requisitos),
  });
}

export function rutasReglas(r: Rutas): Rutas {
  return r
    .agregar("GET", "/api/admin/reglas", privado(listar))
    .agregar("PUT", "/api/admin/reglas", privado(guardar))
    .agregar("POST", "/api/admin/reglas/probar", privado(probar));
}
