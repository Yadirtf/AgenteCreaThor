// Adquisición de conocimiento: lee el YAML y lo valida con un esquema estricto.
// Un error aquí detiene el Worker al arrancar, igual que pydantic en la versión Python.
import { parse } from "yaml";

import {
  BaseConocimientoInvalida,
  OPERADORES,
  TIPOS_ACCION,
  type Accion,
  type Condicion,
  type Regla,
} from "./tipos";

const ID_REGLA = /^[A-Z]{1,4}\d{2,3}$/;

function objeto(valor: unknown, donde: string): Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    throw new BaseConocimientoInvalida(`${donde}: se esperaba un objeto`);
  }
  return valor as Record<string, unknown>;
}

function soloClaves(o: Record<string, unknown>, permitidas: string[], donde: string): void {
  const extra = Object.keys(o).filter((k) => !permitidas.includes(k));
  if (extra.length) throw new BaseConocimientoInvalida(`${donde}: claves no permitidas ${extra.join(", ")}`);
}

function texto(valor: unknown, donde: string, minimo = 1): string {
  if (typeof valor !== "string" || valor.length < minimo) throw new BaseConocimientoInvalida(`${donde}: texto inválido`);
  return valor;
}

function condicion(crudo: unknown, donde: string): Condicion {
  const o = objeto(crudo, donde);
  soloClaves(o, ["hecho", "op", "valor"], donde);
  const op = o.op as Condicion["op"];
  if (!OPERADORES.includes(op)) throw new BaseConocimientoInvalida(`${donde}: operador desconocido ${String(o.op)}`);
  return { hecho: texto(o.hecho, donde), op, valor: o.valor ?? null };
}

function accion(crudo: unknown, donde: string): Accion {
  const o = objeto(crudo, donde);
  soloClaves(o, ["hecho", "tipo", "valor"], donde);
  const tipo = o.tipo as Accion["tipo"];
  if (!TIPOS_ACCION.includes(tipo)) throw new BaseConocimientoInvalida(`${donde}: tipo desconocido ${String(o.tipo)}`);
  if (tipo === "sumar" && typeof o.valor !== "number") {
    throw new BaseConocimientoInvalida(`${donde}: 'sumar' requiere un valor numérico`);
  }
  return { hecho: texto(o.hecho, donde), tipo, valor: o.valor };
}

function regla(crudo: unknown, i: number): Regla {
  const o = objeto(crudo, `regla ${i + 1}`);
  soloClaves(o, ["id", "explicacion", "prioridad", "si", "entonces"], `regla ${i + 1}`);
  const id = texto(o.id, `regla ${i + 1}`);
  if (!ID_REGLA.test(id)) throw new BaseConocimientoInvalida(`${id}: id inválido`);
  const prioridad = o.prioridad ?? 0;
  if (!Number.isInteger(prioridad)) throw new BaseConocimientoInvalida(`${id}: prioridad debe ser entera`);
  if (!Array.isArray(o.si) || !o.si.length) throw new BaseConocimientoInvalida(`${id}: 'si' vacío`);
  if (!Array.isArray(o.entonces) || !o.entonces.length) throw new BaseConocimientoInvalida(`${id}: 'entonces' vacío`);
  return {
    id,
    explicacion: texto(o.explicacion, id, 3),
    prioridad: prioridad as number,
    si: o.si.map((c, j) => condicion(c, `${id}.si[${j}]`)),
    entonces: o.entonces.map((a, j) => accion(a, `${id}.entonces[${j}]`)),
  };
}

export function cargarReglas(textoYaml: string): Regla[] {
  let crudo: unknown;
  try {
    crudo = parse(textoYaml);
  } catch (error) {
    throw new BaseConocimientoInvalida(`YAML inválido: ${(error as Error).message}`);
  }
  const base = objeto(crudo, "base de conocimiento");
  soloClaves(base, ["version", "reglas"], "base de conocimiento");
  if (!Number.isInteger(base.version) || (base.version as number) < 1) {
    throw new BaseConocimientoInvalida("version debe ser un entero >= 1");
  }
  if (!Array.isArray(base.reglas) || !base.reglas.length) throw new BaseConocimientoInvalida("sin reglas");
  const reglas = base.reglas.map(regla);
  const ids = reglas.map((r) => r.id);
  const repetidos = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (repetidos.length) throw new BaseConocimientoInvalida(`IDs de regla repetidos: ${repetidos.join(", ")}`);
  return reglas;
}
