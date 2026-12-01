// Una prueba por regla de las bases de conocimiento reales (mismas que la versión Python).
import { describe, expect, it } from "vitest";

import type { Servicio } from "../src/dominio/catalogo";
import { CALCULADORA, aHechos } from "../src/dominio/cotizador";
import { CALIFICADOR, nuevoLead, type Lead } from "../src/dominio/crm";

const SERVICIO: Servicio = { id: "x", nombre: "X", descripcion: "", categoria: "web", precio_base_cop: 1_000_000, semanas_estimadas: 6, casos_de_uso: [] };
const ids = (req: Record<string, string>) => new Set(CALCULADORA.estimar(SERVICIO, req).reglas_aplicadas.map((r) => r.split(":")[0]));

describe("reglas de precio", () => {
  it.each([
    [{ pagos: "si" }, "P01"], [{ usuarios: "100" }, "P02"], [{ usuarios: "500" }, "P03"],
    [{ integraciones: "2" }, "P04"], [{ integraciones: "3" }, "P05"], [{ sedes: "2" }, "P06"],
    [{ idiomas: "2" }, "P07"], [{ diseno_personalizado: "sí" }, "P08"], [{ mantenimiento: "true" }, "P09"],
    [{ urgencia: "urgente" }, "P10"],
  ])("%o dispara solo %s", (req, regla) => {
    expect(ids(req)).toEqual(new Set([regla]));
  });

  it.each([
    [{ usuarios: "99" }, "P02"], [{ usuarios: "499" }, "P03"], [{ integraciones: "0" }, "P04"],
    [{ sedes: "1" }, "P06"], [{ pagos: "no" }, "P01"],
  ])("límite %o no dispara %s", (req, regla) => {
    expect(ids(req).has(regla)).toBe(false);
  });

  it("sin requisitos da el precio base", () => {
    const e = CALCULADORA.estimar(SERVICIO, {});
    expect([e.precio_min_cop, e.precio_max_cop, e.semanas]).toEqual([1_000_000, 1_200_000, 6]);
  });

  it("aplica el recargo y explica", () => {
    const e = CALCULADORA.estimar(SERVICIO, { pagos: "si" });
    expect([e.precio_min_cop, e.precio_max_cop, e.semanas]).toEqual([1_200_000, 1_440_000, 7]);
    expect(e.reglas_aplicadas).toEqual(["P01: +20 % por integración con pasarela de pagos"]);
  });

  it("encadena P20 → P21 con complejidad alta", () => {
    const e = CALCULADORA.estimar(SERVICIO, { pagos: "si", usuarios: "800" });
    expect(e.reglas_aplicadas.map((r) => r.split(":")[0]).slice(-2)).toEqual(["P20", "P21"]);
    expect([e.precio_min_cop, e.precio_max_cop, e.semanas]).toEqual([1_550_000, 2_090_000, 11]);
    expect(e.requiere_revision_humana).toBe(false);
  });

  it("urgente y complejo requiere revisión humana (P22)", () => {
    const e = CALCULADORA.estimar(SERVICIO, { usuarios: "800", urgencia: "alta" });
    expect(e.requiere_revision_humana).toBe(true);
    expect(e.advertencias).toHaveLength(2);
  });

  it("lista blanca: no se pueden inyectar hechos derivados", () => {
    expect(aHechos({ recargo_pct: "-90", usuarios: "-5", sedes: "abc", pagos: "si" })).toEqual({ pagos: true });
  });
});

describe("reglas de calificación", () => {
  const base = nuevoLead({ id: "L-1", nombre: "Ana", consentimiento_datos: true });
  const calificar = (cambios: Partial<Lead>) => CALIFICADOR.calificar({ ...base, ...cambios });
  const idsLead = (c: Partial<Lead>) => new Set(calificar(c).explicacion.map((r) => r.split(":")[0]));

  it.each([
    [{ presupuesto_cop: 3_000_000 }, "L01"], [{ presupuesto_cop: 1_000_000 }, "L02"], [{ urgencia: "alta" as const }, "L03"],
    [{ es_decisor: true }, "L04"], [{ ultima_cotizacion: { id: "C-1" } }, "L05"], [{ etapa: "cita_agendada" as const }, "L06"],
  ])("%o suma puntos con %s", (cambios, regla) => {
    expect(idsLead(cambios)).toEqual(new Set([regla]));
  });

  it("lead frío no califica", () => {
    expect([calificar({}).puntaje, calificar({}).calificado]).toEqual([0, false]);
  });

  it("encadena L10 → L11", () => {
    const l = calificar({ presupuesto_cop: 5_000_000, es_decisor: true, urgencia: "alta" });
    expect([l.puntaje, l.calificado, l.prioridad]).toEqual([70, true, "alta"]);
  });

  it("pedir humano escala con prioridad alta", () => {
    const l = calificar({ pidio_humano: true });
    expect([l.calificado, l.prioridad]).toEqual([true, "alta"]);
  });
});
