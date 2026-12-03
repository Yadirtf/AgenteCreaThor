import { describe, expect, it } from "vitest";

import { nuevosParaLaWeb } from "../src/chat/control";
import { anotar, anotarIngeniero, nuevaSesion } from "../src/chat/sesion";
import { RepositorioReglas } from "../src/datos/reglas";
import { RepositorioSesiones } from "../src/datos/sesiones";
import { CATALOGO } from "../src/dominio/catalogo";
import { CALCULADORA, REGLAS_PRECIO, calculadoraCon } from "../src/dominio/cotizador";
import { aplicarCambios, limpiarCambiosReglas } from "../src/dominio/reglas_editables";
import { RepositorioPropuestas } from "../src/datos/propuestas";
import { RepositorioProyectos } from "../src/datos/proyectos";
import { HITOS_POR_DEFECTO, validarPropuesta, vigente } from "../src/dominio/propuesta";
import { MAX_NOVEDADES, avance, marcarHito, publicarNovedad } from "../src/dominio/proyecto";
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

describe("propuestas y proyectos", () => {
  const base = { titulo: "App de pedidos", valor_cop: 10_000_000, alcance: ["Pedidos", " "], hitos: HITOS_POR_DEFECTO(10) };

  it("los hitos por defecto suman 100 % y las semanas pedidas", () => {
    const h = HITOS_POR_DEFECTO(10);
    expect(h.reduce((t, x) => t + x.pago_pct, 0)).toBe(100);
    expect(h.reduce((t, x) => t + x.semanas, 0)).toBe(10);
  });

  it("valida la propuesta del panel", () => {
    expect(validarPropuesta(base)).toMatchObject({ alcance: ["Pedidos"], validez_dias: 15 });
    expect(validarPropuesta({ ...base, hitos: [{ nombre: "Todo", semanas: 4, pago_pct: 90 }] })).toBeTypeOf("string");
    expect(validarPropuesta({ ...base, alcance: [] })).toBeTypeOf("string");
    expect(validarPropuesta({ ...base, valor_cop: 0 })).toBeTypeOf("string");
    expect(vigente({ enviada_en: "2026-12-01T00:00:00Z", validez_dias: 15 }, new Date("2026-12-10T00:00:00Z"))).toBe(true);
    expect(vigente({ enviada_en: "2026-12-01T00:00:00Z", validez_dias: 15 }, new Date("2026-12-20T00:00:00Z"))).toBe(false);
  });

  it("solo se acepta una propuesta enviada, una sola vez, y el proyecto es único", async () => {
    const db = crearD1();
    const repo = new RepositorioPropuestas(db);
    const p = await repo.crear("Q-1", validarPropuesta(base) as never);
    expect(p.semanas).toBe(10);
    expect(await repo.responder(p.id, "aceptada")).toBeNull(); // borrador
    await repo.enviar(p.id);
    const aceptada = await repo.responder(p.id, "aceptada");
    expect(aceptada?.estado).toBe("aceptada");
    expect(await repo.responder(p.id, "rechazada")).toBeNull();
    expect(await repo.actualizar(p.id, validarPropuesta(base) as never)).toBeNull();
    const proyectos = new RepositorioProyectos(db);
    const a = await proyectos.desdePropuesta(aceptada!);
    const b = await proyectos.desdePropuesta(aceptada!);
    expect(b.id).toBe(a.id);
    expect(a.hitos.map((x) => x.estado)).toEqual(["en_curso", "pendiente", "pendiente"]);
    expect((await proyectos.porEnlace(a.enlace))?.id).toBe(a.id);
  });

  it("marcar un hito listo arranca el siguiente y suma al avance", () => {
    const hitos = [{ nombre: "A", estado: "en_curso" as const }, { nombre: "B", estado: "pendiente" as const }];
    const r = marcarHito(hitos, 0, "listo", new Date("2026-12-03T00:00:00Z"));
    expect(r.map((x) => x.estado)).toEqual(["listo", "en_curso"]);
    expect(r[0]?.listo_en).toBe("2026-12-03T00:00:00.000Z");
    expect(avance(r)).toBe(75);
    expect(marcarHito(r, 0, "en_curso")[0]).not.toHaveProperty("listo_en");
    let n: { texto: string; en: string }[] = [];
    for (let i = 0; i < MAX_NOVEDADES + 5; i++) n = publicarNovedad(n, `n${i}`);
    expect(n).toHaveLength(MAX_NOVEDADES);
    expect(n[0]?.texto).toBe(`n${MAX_NOVEDADES + 4}`);
  });
});
