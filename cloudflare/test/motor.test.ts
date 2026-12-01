import { describe, expect, it } from "vitest";

import { cargarReglas } from "../src/motor/cargador";
import { MotorInferencia } from "../src/motor/motor";
import { BaseConocimientoInvalida } from "../src/motor/tipos";

const BASE = `
version: 1
reglas:
  - id: R01
    explicacion: "suma diez"
    prioridad: 50
    si: [{hecho: a, op: "==", valor: true}]
    entonces: [{hecho: total, tipo: sumar, valor: 10}]
  - id: R02
    explicacion: "deduce alto"
    prioridad: 10
    si: [{hecho: total, op: ">=", valor: 10}]
    entonces: [{hecho: nivel, tipo: asignar, valor: alto}, {hecho: notas, tipo: agregar, valor: "x"}]
`;

describe("motor de inferencia", () => {
  it("encadena hacia adelante y explica cada paso", () => {
    const r = new MotorInferencia(cargarReglas(BASE)).inferir({ a: true });
    expect(r.hechos).toMatchObject({ total: 10, nivel: "alto", notas: ["x"] });
    expect(r.reglasAplicadas).toEqual(["R01: suma diez", "R02: deduce alto"]);
    expect(r.traza[1]?.condiciones).toEqual(["total >= 10"]);
  });

  it("no dispara nada sin hechos y respeta la refracción", () => {
    expect(new MotorInferencia(cargarReglas(BASE)).inferir({}).traza).toHaveLength(0);
  });

  it("tipos incomparables no cumplen la condición", () => {
    expect(new MotorInferencia(cargarReglas(BASE)).inferir({ total: "mucho" }).traza).toHaveLength(0);
  });

  it.each([
    ["id inválido", BASE.replace("R01", "r1")],
    ["ids repetidos", BASE.replace("R02", "R01")],
    ["operador desconocido", BASE.replace('op: "=="', 'op: "~"')],
    ["sumar no numérico", BASE.replace("valor: 10}", 'valor: "diez"}')],
    ["clave extra", BASE.replace("prioridad: 50", "prioridad: 50\n    otra: 1")],
    ["yaml roto", "version: [1"],
  ])("rechaza la base de conocimiento: %s", (_, texto) => {
    expect(() => cargarReglas(texto)).toThrow(BaseConocimientoInvalida);
  });
});
