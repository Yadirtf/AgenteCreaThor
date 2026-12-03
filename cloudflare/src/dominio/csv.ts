// CSV que Excel en español abre bien: separador «;», UTF-8 con BOM y sin fórmulas inyectadas.

export interface Columna<T> {
  titulo: string;
  valor: (fila: T) => string | number | boolean;
}

/** Una celda que empieza por = + - @ (o tab/retorno) se ejecutaría como fórmula al abrirla. */
const PELIGROSO = /^[=+\-@\t\r]/;
/** Un teléfono como «+57 318 475 0620» no es fórmula: se deja tal cual. */
const TELEFONO = /^\+?[\d\s()-]+$/;

export function celda(v: string | number | boolean): string {
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "sí" : "no";
  const texto = PELIGROSO.test(v) && !TELEFONO.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function aCsv<T>(columnas: Columna<T>[], filas: T[]): string {
  const lineas = [columnas.map((c) => celda(c.titulo)).join(";")];
  for (const f of filas) lineas.push(columnas.map((c) => celda(c.valor(f))).join(";"));
  return `﻿${lineas.join("\r\n")}\r\n`;
}
