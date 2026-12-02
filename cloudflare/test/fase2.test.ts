import { describe, expect, it } from "vitest";

import { RepositorioAgenda } from "../src/datos/agenda";
import { contar, tablero } from "../src/datos/metricas";
import { RepositorioPortafolio, validarCaso } from "../src/datos/portafolio";
import { RepositorioServicios, type ServicioEditable, validarServicio } from "../src/datos/servicios";
import { HORARIO_POR_DEFECTO, esHorarioLaboral, espaciosLibres, limpiarHorario } from "../src/dominio/agenda";
import { CATALOGO_YAML } from "../src/dominio/catalogo";
import { crearD1 } from "./d1";

// Lunes 7 de diciembre de 2026, 6:00 a. m. en Bogotá.
const LUNES = new Date("2026-12-07T06:00:00-05:00");
const bogota = (iso: string) => new Date(`${iso}-05:00`);

describe("agenda editable", () => {
  it("limpia el horario del panel y rechaza lo inválido", () => {
    expect(limpiarHorario({ 0: [10, 9], 6: [] })).toEqual({ 0: [9, 10] });
    expect(limpiarHorario({ 0: [9, 9] })).toBeNull();
    expect(limpiarHorario({ 7: [9] })).toBeNull();
    expect(limpiarHorario({ 1: [3] })).toBeNull();
    expect(limpiarHorario([1, 2])).toBeNull();
    expect(limpiarHorario("x")).toBeNull();
  });

  it("los bloqueos quitan espacios y vuelven inválido ese horario", () => {
    const d = { horario: { 0: [9, 10, 11] }, bloqueos: [{ id: "b", desde: bogota("2026-12-07T10:00:00"), hasta: bogota("2026-12-07T11:00:00"), motivo: "" }] };
    const libres = espaciosLibres(LUNES, 1, [], 50, d).map((x) => x.toISOString());
    expect(libres).toEqual([bogota("2026-12-07T09:00:00").toISOString(), bogota("2026-12-07T11:00:00").toISOString()]);
    expect(esHorarioLaboral(bogota("2026-12-07T10:00:00"), d)).toBe(false);
    expect(esHorarioLaboral(bogota("2026-12-07T09:00:00"), d)).toBe(true);
  });

  it("usa el horario por defecto hasta que se guarda uno propio (aunque quede vacío)", async () => {
    const repo = new RepositorioAgenda(crearD1());
    expect((await repo.disponibilidad(LUNES)).horario).toEqual(HORARIO_POR_DEFECTO);
    await repo.guardarHorario({ 2: [15, 16] });
    expect((await repo.disponibilidad(LUNES)).horario).toEqual({ 2: [15, 16] });
    await repo.guardarHorario({});
    expect((await repo.disponibilidad(LUNES)).horario).toEqual({});
  });

  it("guarda bloqueos, ignora los vencidos y los quita", async () => {
    const repo = new RepositorioAgenda(crearD1());
    await repo.agregarBloqueo({ id: "viejo", desde: bogota("2026-11-01T00:00:00"), hasta: bogota("2026-11-02T00:00:00"), motivo: "" });
    await repo.agregarBloqueo({ id: "viaje", desde: bogota("2026-12-10T00:00:00"), hasta: bogota("2026-12-11T00:00:00"), motivo: "Viaje" });
    const { bloqueos } = await repo.disponibilidad(LUNES);
    expect(bloqueos.map((b) => b.id)).toEqual(["viaje"]);
    expect(bloqueos[0]?.desde).toBeInstanceOf(Date);
    await repo.quitarBloqueo("viaje");
    expect((await repo.disponibilidad(LUNES)).bloqueos).toEqual([]);
  });
});

describe("catálogo editable", () => {
  it("sin nada guardado usa la semilla; guardado, solo ofrece lo activo y en orden", async () => {
    const repo = new RepositorioServicios(crearD1());
    expect((await repo.todos()).map((s) => s.id)).toEqual(CATALOGO_YAML.map((s) => s.id));
    const [a, b] = (await repo.todos()) as [ServicioEditable, ServicioEditable];
    await repo.guardarTodos([{ ...b, activo: true }, { ...a, activo: false }]);
    expect((await repo.todos()).map((s) => [s.id, s.activo])).toEqual([[b.id, true], [a.id, false]]);
    const catalogo = await repo.catalogo();
    expect(catalogo.obtener(b.id)).toBeTruthy();
    expect(catalogo.obtener(a.id)).toBeFalsy();
  });

  it("valida lo que llega del panel", () => {
    const base = { id: "app-web", nombre: "App web", precio_base_cop: 3_000_000, semanas_estimadas: 6, casos_de_uso: [" tienda ", ""] };
    expect(validarServicio(base)).toMatchObject({ id: "app-web", casos_de_uso: ["tienda"], activo: true, categoria: "software" });
    expect(validarServicio({ ...base, id: "App Web" })).toBeTypeOf("string");
    expect(validarServicio({ ...base, nombre: " " })).toBeTypeOf("string");
    expect(validarServicio({ ...base, precio_base_cop: -1 })).toBeTypeOf("string");
    expect(validarServicio({ ...base, semanas_estimadas: 0 })).toBeTypeOf("string");
  });
});

describe("portafolio", () => {
  it("solo acepta enlaces https y genera id si falta", () => {
    expect(validarCaso({ titulo: "X", enlace: "http://a.co" })).toBeTypeOf("string");
    expect(validarCaso({ titulo: "X", enlace: "javascript:alert(1)" })).toBeTypeOf("string");
    expect(validarCaso({ titulo: "" })).toBeTypeOf("string");
    const caso = validarCaso({ titulo: "Pedidos", enlace: "https://a.co", publicado: true });
    expect(caso).toMatchObject({ titulo: "Pedidos", publicado: true });
    expect((caso as { id: string }).id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("la portada solo ve los publicados", async () => {
    const repo = new RepositorioPortafolio(crearD1());
    const caso = (t: string, publicado: boolean) => validarCaso({ titulo: t, publicado }) as Exclude<ReturnType<typeof validarCaso>, string>;
    await repo.guardarTodos([caso("Uno", true), caso("Dos", false)]);
    expect((await repo.todos(true)).map((c) => c.titulo)).toEqual(["Uno"]);
    expect((await repo.todos(false)).map((c) => c.titulo)).toEqual(["Uno", "Dos"]);
  });
});

describe("métricas", () => {
  it("cuenta por día de Bogotá y arma el tablero con días en cero", async () => {
    const db = crearD1();
    const ahora = new Date("2026-12-07T15:00:00Z");
    await contar(db, "conversaciones:web", ahora);
    await contar(db, "conversaciones:web", ahora);
    await contar(db, "mensajes:web", ahora);
    // 11 p. m. del día anterior en Bogotá (4 a. m. UTC del 7).
    await contar(db, "conversaciones:telegram", new Date("2026-12-07T04:00:00Z"));
    const t = await tablero(db, 7, ahora);
    expect(t.serie).toHaveLength(7);
    expect(t.serie.at(-1)).toEqual({ dia: "2026-12-07", conversaciones: 2, clientes: 0 });
    expect(t.serie.at(-2)?.conversaciones).toBe(1);
    expect(t.totales).toMatchObject({ conversaciones: 3, mensajes: 1, cotizaciones: 0, ganados: 0 });
  });
});
