// Evalúa la parte SI de una regla. Igual que en Python: tipos incomparables = no se cumple.
import type { Condicion, Hechos } from "./tipos";

function iguales(a: unknown, b: unknown): boolean {
  return a === b;
}

function comparar(a: unknown, b: unknown, f: (x: number | string, y: number | string) => boolean): boolean {
  const ambosNumeros = typeof a === "number" && typeof b === "number";
  const ambosTexto = typeof a === "string" && typeof b === "string";
  return (ambosNumeros || ambosTexto) && f(a as number | string, b as number | string);
}

function pertenece(elemento: unknown, coleccion: unknown): boolean {
  if (Array.isArray(coleccion)) return coleccion.some((x) => iguales(x, elemento));
  if (typeof coleccion === "string" && typeof elemento === "string") return coleccion.includes(elemento);
  return false;
}

export function seCumple(c: Condicion, hechos: Hechos): boolean {
  const existe = Object.prototype.hasOwnProperty.call(hechos, c.hecho);
  if (c.op === "existe") return existe;
  if (c.op === "no_existe") return !existe;
  if (!existe) return false;
  const v = hechos[c.hecho];
  switch (c.op) {
    case "==":
      return iguales(v, c.valor);
    case "!=":
      return !iguales(v, c.valor);
    case ">":
      return comparar(v, c.valor, (x, y) => x > y);
    case ">=":
      return comparar(v, c.valor, (x, y) => x >= y);
    case "<":
      return comparar(v, c.valor, (x, y) => x < y);
    case "<=":
      return comparar(v, c.valor, (x, y) => x <= y);
    case "en":
      return pertenece(v, c.valor);
    case "contiene":
      return pertenece(c.valor, v);
  }
}

export function describirCondicion(c: Condicion): string {
  if (c.op === "existe" || c.op === "no_existe") return `${c.hecho} ${c.op}`;
  return `${c.hecho} ${c.op} ${JSON.stringify(c.valor)}`;
}
