// Lo que el panel puede cambiar de una regla de precio: encenderla o apagarla, su explicación y
// los números que suma (porcentajes y semanas). Las condiciones (SI…) no se tocan desde el panel:
// cambiarlas sin pruebas podría producir precios absurdos; para eso está el YAML con sus pruebas.
import type { Regla } from "../motor/tipos";

export interface CambioRegla {
  activa: boolean;
  explicacion: string;
  /** Valor de cada acción «sumar», en el mismo orden que en el YAML. */
  valores: number[];
}
export type CambiosReglas = Record<string, CambioRegla>;

/** Hechos numéricos que el panel puede ajustar, con su rango permitido. */
export const AJUSTABLES: Record<string, { min: number; max: number; unidad: string }> = {
  recargo_pct: { min: -50, max: 200, unidad: "%" },
  margen_extra_pct: { min: 0, max: 100, unidad: "% de margen" },
  semanas_extra: { min: 0, max: 26, unidad: "semanas" },
};

export const ajustables = (r: Regla) => r.entonces.filter((a) => a.tipo === "sumar" && a.hecho in AJUSTABLES);

/** Aplica los cambios guardados sobre las reglas base; las apagadas desaparecen. */
export function aplicarCambios(base: readonly Regla[], cambios: CambiosReglas): Regla[] {
  return base.flatMap((r) => {
    const c = cambios[r.id];
    if (!c) return [r];
    if (!c.activa) return [];
    let i = 0;
    const entonces = r.entonces.map((a) => {
      if (a.tipo !== "sumar" || !(a.hecho in AJUSTABLES)) return a;
      const v = c.valores[i++];
      return typeof v === "number" ? { ...a, valor: v } : a;
    });
    return [{ ...r, explicacion: c.explicacion || r.explicacion, entonces }];
  });
}

/** Valida lo que llega del panel contra las reglas base. Devuelve los cambios limpios o un error. */
export function limpiarCambiosReglas(base: readonly Regla[], crudo: unknown): CambiosReglas | string {
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) return "Formato inválido";
  const limpio: CambiosReglas = {};
  for (const [id, c] of Object.entries(crudo as Record<string, unknown>)) {
    const regla = base.find((r) => r.id === id);
    if (!regla) return `No existe la regla ${id}`;
    const o = (c ?? {}) as Record<string, unknown>;
    const acciones = ajustables(regla);
    const valores = Array.isArray(o.valores) ? o.valores : [];
    if (valores.length !== acciones.length) return `${id}: faltan valores`;
    for (const [j, v] of valores.entries()) {
      const rango = AJUSTABLES[acciones[j]!.hecho]!;
      if (typeof v !== "number" || !Number.isInteger(v) || v < rango.min || v > rango.max) {
        return `${id}: ${acciones[j]!.hecho} debe estar entre ${rango.min} y ${rango.max}`;
      }
    }
    const explicacion = typeof o.explicacion === "string" ? o.explicacion.trim().slice(0, 160) : "";
    if (explicacion.length < 3) return `${id}: la explicación es muy corta`;
    limpio[id] = { activa: o.activa !== false, explicacion, valores: valores as number[] };
  }
  return limpio;
}
