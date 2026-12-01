import { describe, expect, it } from "vitest";

import { esHorarioLaboral, espaciosLibres } from "../src/dominio/agenda";
import { CATALOGO } from "../src/dominio/catalogo";
import { etiquetaEspacio, fechaYHora, isoBogota } from "../src/dominio/fechas";
import { formatearCop } from "../src/dominio/texto";

// Lunes 30 de noviembre de 2026, 7:00 a. m. en Bogotá = 12:00 UTC.
const LUNES_7AM = new Date("2026-11-30T12:00:00Z");

describe("agenda en hora de Bogotá", () => {
  it("ofrece espacios con 2 h de anticipación y salta el domingo", () => {
    const libres = espaciosLibres(LUNES_7AM, 7, []);
    expect(isoBogota(libres[0]!)).toBe("2026-11-30T09:00:00-05:00");
    expect(libres.some((d) => d.getUTCDay() === 0)).toBe(false);
    expect(libres.filter((d) => isoBogota(d).startsWith("2026-12-05"))).toHaveLength(2); // sábado
  });

  it("no ofrece horarios ocupados", () => {
    const ocupado = new Date("2026-11-30T14:00:00Z"); // 9:00 Bogotá
    expect(espaciosLibres(LUNES_7AM, 1, [ocupado]).map(isoBogota)).not.toContain("2026-11-30T09:00:00-05:00");
  });

  it("valida el horario laboral", () => {
    expect(esHorarioLaboral(new Date("2026-12-01T08:00:00-05:00"))).toBe(true);
    expect(esHorarioLaboral(new Date("2026-12-01T12:00:00-05:00"))).toBe(false);
    expect(esHorarioLaboral(new Date("2026-12-06T09:00:00-05:00"))).toBe(false); // domingo
  });

  it("etiquetas y fechas en español", () => {
    expect(etiquetaEspacio(new Date("2026-12-01T14:00:00-05:00"))).toBe("martes 1/12 · 2:00 p. m.");
    expect(fechaYHora(new Date("2026-11-30T22:48:00Z"))).toBe("30 de noviembre de 2026, 5:48 p. m. (hora de Colombia)");
  });
});

describe("catálogo", () => {
  it("busca sin tildes y por presupuesto", () => {
    expect(CATALOGO.buscar("facturación").map((s) => s.id)).toEqual(["desarrollo-medida"]);
    expect(CATALOGO.buscar("", 4_500_000).map((s) => s.id)).toEqual(["app-android"]);
    expect(formatearCop(1_200_000)).toBe("$1.200.000");
  });
});
