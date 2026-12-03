// La cabecera de las páginas estáticas debe ser la misma que genera navegacion.ts.
// Para actualizarlas: npm run cabecera
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { cabecera, estampar, PAGINAS_ESTATICAS } from "../src/publico/navegacion";

const PUBLICO = join(__dirname, "..", "public");
const actualizar = process.env.ACTUALIZAR_CABECERA === "1";

describe("cabecera compartida", () => {
  for (const { archivo, pagina, idioma } of PAGINAS_ESTATICAS) {
    it(`${archivo} usa la cabecera común`, () => {
      const ruta = join(PUBLICO, archivo);
      const actual = readFileSync(ruta, "utf8");
      const esperado = estampar(actual, pagina, idioma);
      if (actualizar && esperado !== actual) writeFileSync(ruta, esperado);
      else expect(actual, "Ejecuta «npm run cabecera»").toBe(esperado);
    });
  }

  it("marca la página actual y cambia de idioma", () => {
    const es = cabecera("agendar").valor;
    expect(es).toContain('<a href="/agendar.html" aria-current="page">Agendar</a>');
    expect(es).toContain('href="/en/"');
    const en = cabecera("inicio", "en").valor;
    expect(en).toContain("Get a quote");
    expect(en).toContain('href="/en/#chat"');
    expect(en).not.toContain("aria-current");
  });
});
