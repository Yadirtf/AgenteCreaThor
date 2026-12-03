import { describe, expect, it } from "vitest";

import { nuevosParaLaWeb } from "../src/chat/control";
import { anotar, anotarIngeniero, nuevaSesion } from "../src/chat/sesion";
import { RepositorioReglas } from "../src/datos/reglas";
import { RepositorioSesiones } from "../src/datos/sesiones";
import { CATALOGO } from "../src/dominio/catalogo";
import { CALCULADORA, REGLAS_PRECIO, calculadoraCon } from "../src/dominio/cotizador";
import { aplicarCambios, limpiarCambiosReglas } from "../src/dominio/reglas_editables";
import { crearD1 } from "./d1";

const servicio = CATALOGO.obtener("app-android")!;

describe("tomar el control del chat", () => {
  it("una conversación atendida no caduca a las 6 horas", async () => {
    const repo = new RepositorioSesiones(crearD1());
    const ahora = Date.now();
    const libre = nuevaSesion("a".repeat(32));
    const atendida = { ...nuevaSesion("b".repeat(32)), atendida: ahora };
    await repo.guardar(libre, ahora);
    await repo.guardar(atendida, ahora);
    const despues = ahora + 7 * 3_600_000;
    expect(await repo.obtener(libre.id, despues)).toBeNull();
    expect((await repo.obtener(atendida.id, despues))?.atendida).toBe(ahora);
    expect(await repo.obtener(atendida.id, ahora + 8 * 86_400_000)).toBeNull();
  });

  it("encuentra la conversación de un lead por su id", async () => {
    const repo = new RepositorioSesiones(crearD1());
    const s = nuevaSesion("c0ffee1234" + "0".repeat(22));
    await repo.guardar(s);
    expect((await repo.deLead("W-c0ffee1234"))?.id).toBe(s.id);
    expect(await repo.deLead("W-0000000000")).toBeNull();
  });

  it("la web solo recibe tus mensajes nuevos", () => {
    const s = nuevaSesion();
    anotar(s, "hola", ["¡Hola!"], 1000);
    anotarIngeniero(s, "Te escribo yo", 2000);
    anotarIngeniero(s, "¿Seguimos?", 3000);
    expect(nuevosParaLaWeb(s, 2000)).toEqual({ mensajes: ["¿Seguimos?"], ultimo: 3000, atendida: false });
    expect(nuevosParaLaWeb(s, 3000).mensajes).toEqual([]);
  });
});

describe("editor de reglas de precio", () => {
  const conPagos = { pagos: "si" };

  it("sin cambios da el mismo precio que el YAML", () => {
    expect(calculadoraCon(aplicarCambios(REGLAS_PRECIO, {})).estimar(servicio, conPagos)).toEqual(CALCULADORA.estimar(servicio, conPagos));
  });

  it("cambia el recargo, la explicación y puede apagar reglas", () => {
    const cambios = limpiarCambiosReglas(REGLAS_PRECIO, { P01: { activa: true, explicacion: "+30 % por pagos", valores: [30, 1] } });
    expect(typeof cambios).toBe("object");
    const e = calculadoraCon(aplicarCambios(REGLAS_PRECIO, cambios as never)).estimar(servicio, conPagos);
    expect(e.precio_min_cop).toBe(Math.round((servicio.precio_base_cop * 1.3) / 10_000) * 10_000);
    expect(e.reglas_aplicadas[0]).toBe("P01: +30 % por pagos");
    const apagada = aplicarCambios(REGLAS_PRECIO, { P01: { activa: false, explicacion: "x x", valores: [20, 1] } });
    expect(calculadoraCon(apagada).estimar(servicio, conPagos).precio_min_cop).toBe(servicio.precio_base_cop);
  });

  it("rechaza reglas inexistentes y valores fuera de rango", () => {
    expect(limpiarCambiosReglas(REGLAS_PRECIO, { X99: { activa: true, explicacion: "abc", valores: [] } })).toBeTypeOf("string");
    expect(limpiarCambiosReglas(REGLAS_PRECIO, { P01: { activa: true, explicacion: "abc", valores: [900, 1] } })).toBeTypeOf("string");
    expect(limpiarCambiosReglas(REGLAS_PRECIO, { P01: { activa: true, explicacion: "abc", valores: [20] } })).toBeTypeOf("string");
    expect(limpiarCambiosReglas(REGLAS_PRECIO, { P01: { activa: true, explicacion: "", valores: [20, 1] } })).toBeTypeOf("string");
    expect(limpiarCambiosReglas(REGLAS_PRECIO, [])).toBeTypeOf("string");
  });

  it("guarda los ajustes en D1 y la calculadora los usa", async () => {
    const repo = new RepositorioReglas(crearD1());
    expect(await repo.cambios()).toEqual({});
    await repo.guardar({ P01: { activa: true, explicacion: "+50 % por pagos", valores: [50, 1] } });
    const e = (await repo.calculadora()).estimar(servicio, conPagos);
    expect(e.precio_min_cop).toBe(Math.round((servicio.precio_base_cop * 1.5) / 10_000) * 10_000);
  });
});
