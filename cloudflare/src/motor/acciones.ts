// Ejecuta la parte ENTONCES de una regla sobre la memoria de trabajo.
import type { Accion, Hechos } from "./tipos";

export function ejecutar(a: Accion, memoria: Hechos): void {
  switch (a.tipo) {
    case "asignar":
      memoria[a.hecho] = a.valor;
      return;
    case "sumar":
      memoria[a.hecho] = Number(memoria[a.hecho] ?? 0) + Number(a.valor);
      return;
    case "agregar": {
      const previo = memoria[a.hecho];
      memoria[a.hecho] = [...(Array.isArray(previo) ? previo : []), a.valor];
      return;
    }
  }
}

export function describirAccion(a: Accion): string {
  const simbolo = { asignar: "=", sumar: "+=", agregar: "<<" }[a.tipo];
  return `${a.hecho} ${simbolo} ${JSON.stringify(a.valor)}`;
}
