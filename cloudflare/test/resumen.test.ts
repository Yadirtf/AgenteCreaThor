import { describe, expect, it } from "vitest";

import type { Canal } from "../src/avisos/canal";
import { enviarResumen, textoResumen } from "../src/avisos/resumen";
import { RegistroIdempotencia } from "../src/datos/avisos";
import { RepositorioLeads } from "../src/datos/leads";
import { nuevoLead } from "../src/dominio/crm";
import { crearD1 } from "./d1";

// Miércoles 2 de diciembre de 2026, 7:00 a. m. en Bogotá.
const SIETE_AM = new Date("2026-12-02T12:00:00Z");

function canalFalso() {
  const enviados: string[] = [];
  const canal: Canal = { nombre: "falso", enviar: async (t) => void enviados.push(t), enviarDocumento: async () => {} };
  return { canal, enviados };
}

describe("resumen diario", () => {
  it("cuenta clientes nuevos, reuniones de hoy y pendientes", () => {
    const texto = textoResumen(
      { nuevos: [{ nombre: "Ana", canal: "web" }], citasHoy: [{ inicio: new Date("2026-12-02T14:00:00Z"), nombre: "Carlos", modalidad: "presencial_mocoa" }], sinAgendar: 2, escalados: 1, panel: "https://x/admin/" },
      SIETE_AM,
    );
    expect(texto).toContain("miércoles 2/12");
    expect(texto).toContain("1 cliente nuevo en 24 h");
    expect(texto).toContain("9:00 a. m. · Carlos · en persona en Mocoa");
    expect(texto).toContain("2 cotizados sin agendar");
    expect(texto).toContain("https://x/admin/");
  });

  it("se envía una sola vez al día y solo a las 7 a. m.", async () => {
    const db = crearD1();
    await new RepositorioLeads(db).guardar(nuevoLead({ id: "W-1", nombre: "Ana", consentimiento_datos: true }));
    const { canal, enviados } = canalFalso();
    const registro = new RegistroIdempotencia(db);
    expect(await enviarResumen(db, canal, registro, new Date("2026-12-02T13:00:00Z"), "p")).toBe(false);
    expect(await enviarResumen(db, canal, registro, SIETE_AM, "p")).toBe(true);
    expect(await enviarResumen(db, canal, registro, SIETE_AM, "p")).toBe(false);
    expect(enviados).toHaveLength(1);
  });
});
