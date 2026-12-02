// Catálogo de servicios. servicios.yaml es la semilla; desde el panel se edita en D1
// (datos/servicios.ts) y, una vez guardado allí, el YAML deja de usarse.
import { parse } from "yaml";

import servicios from "../conocimiento/servicios.yaml";
import { normalizar } from "./texto";

export interface Servicio {
  id: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio_base_cop: number;
  semanas_estimadas: number;
  casos_de_uso: string[];
}

export function cargarCatalogo(textoYaml: string): Servicio[] {
  const crudo = parse(textoYaml) as { servicios?: Record<string, unknown>[] };
  if (!Array.isArray(crudo?.servicios)) throw new Error("servicios.yaml: falta la lista 'servicios'");
  return crudo.servicios.map((s) => ({
    id: String(s.id),
    nombre: String(s.nombre),
    descripcion: String(s.descripcion),
    categoria: String(s.categoria),
    precio_base_cop: Math.trunc(Number(s.precio_base_cop)),
    semanas_estimadas: Math.trunc(Number(s.semanas_estimadas)),
    casos_de_uso: Array.isArray(s.casos_de_uso) ? s.casos_de_uso.map(String) : [],
  }));
}

export class Catalogo {
  constructor(private readonly servicios: readonly Servicio[]) {}

  obtener(id: string): Servicio | undefined {
    return this.servicios.find((s) => s.id === id);
  }

  /** Filtra por palabra clave (sin tildes) y presupuesto máximo (0 = sin límite). */
  buscar(palabraClave = "", presupuestoMax = 0): Servicio[] {
    const clave = normalizar(palabraClave);
    return this.servicios.filter((s) => {
      if (presupuestoMax && s.precio_base_cop > presupuestoMax) return false;
      const texto = normalizar([s.nombre, s.descripcion, ...s.casos_de_uso].join(" "));
      return !clave || texto.includes(clave);
    });
  }
}

export const CATALOGO_YAML: readonly Servicio[] = cargarCatalogo(servicios);
export const CATALOGO = new Catalogo(CATALOGO_YAML);
