import { describe, expect, it } from "vitest";

import { RepositorioResenas, RepositorioSoporte } from "../src/datos/postventa";
import { Bandeja } from "../src/datos/bandeja";
import { leerResena, leerSolicitud } from "../src/dominio/postventa";
import { avance } from "../src/dominio/proyecto";
import { bloqueResena, bloqueSoporte } from "../src/publico/vista_postventa";
import type { Proyecto } from "../src/dominio/proyecto";
import { crearD1 } from "./d1";

const form = (datos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(datos)) f.append(k, v);
  return f;
};

const proyecto = (estado: Proyecto["estado"] = "activo"): Proyecto => ({
  id: "PR-1", lead_id: "W-1", propuesta_id: null, enlace: "a".repeat(32), nombre: "App de pedidos", estado,
  hitos: [{ nombre: "Diseño", estado: "listo" }, { nombre: "Desarrollo", estado: "en_curso" }], novedades: [], creado_en: "", actualizado_en: "",
});

describe("soporte desde el portal", () => {
  it("valida el formulario", () => {
    expect(leerSolicitud(form({ tipo: "fallo", texto: "No carga el pago con Nequi", urgente: "si" }))).toEqual({ tipo: "fallo", texto: "No carga el pago con Nequi", urgente: true });
    expect(leerSolicitud(form({ tipo: "otro", texto: "No carga el pago con Nequi" }))).toBeTypeOf("string");
    expect(leerSolicitud(form({ tipo: "duda", texto: "corto" }))).toBeTypeOf("string");
  });

  it("guarda, responde y se borra con el cliente", async () => {
    const db = crearD1();
    const repo = new RepositorioSoporte(db);
    const s = await repo.crear({ proyecto_id: "PR-1", lead_id: "W-1", tipo: "cambio", texto: "Agregar un botón de domicilios", urgente: false });
    expect(s.estado).toBe("abierta");
    const r = await repo.actualizar(s.id, "resuelta", "Listo, ya está en la app.");
    expect(r).toMatchObject({ estado: "resuelta", respuesta: "Listo, ya está en la app." });
    await new Bandeja(db).borrarTodo("W-1");
    expect(await repo.deProyecto("PR-1")).toEqual([]);
  });

  it("el portal escapa lo que escribió el cliente", () => {
    const s = { id: "S-1", proyecto_id: "PR-1", lead_id: "W-1", tipo: "duda" as const, texto: "<script>x</script>", urgente: false, estado: "abierta" as const, respuesta: "", creada_en: new Date().toISOString(), actualizada_en: "" };
    const html = bloqueSoporte(proyecto(), [s], "soporte").valor;
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("¡Recibido!");
  });
});

describe("reseñas", () => {
  it("valida estrellas, opinión y nombre", () => {
    expect(leerResena(form({ estrellas: "5", texto: "Excelente trabajo, muy cumplidos", autor: "Ana", publicar: "si" }))).toMatchObject({ estrellas: 5, permite_publicar: true });
    expect(leerResena(form({ estrellas: "6", texto: "Excelente trabajo", autor: "Ana" }))).toBeTypeOf("string");
    expect(leerResena(form({ estrellas: "4", texto: "Excelente trabajo", autor: "" }))).toBeTypeOf("string");
  });

  it("solo se ofrece al terminar el proyecto", () => {
    expect(bloqueResena(proyecto(), null, null).valor).toBe("");
    expect(bloqueResena(proyecto("terminado"), null, null).valor).toContain("¿Cómo te fue");
    expect(avance(proyecto().hitos)).toBe(75);
  });

  it("solo se publica con permiso y al editarla vuelve a revisión", async () => {
    const repo = new RepositorioResenas(crearD1());
    const base = { proyecto_id: "PR-1", lead_id: "W-1", estrellas: 5, texto: "Muy buen trabajo", autor: "Ana", negocio: "Panadería", permite_publicar: true };
    await repo.guardar(base);
    expect(await repo.publicas()).toEqual([]);
    expect(await repo.publicar("PR-1", true)).toBe(true);
    expect((await repo.publicas()).map((r) => r.autor)).toEqual(["Ana"]);
    await repo.guardar({ ...base, texto: "Lo cambié" });
    expect(await repo.publicas()).toEqual([]);
    await repo.guardar({ ...base, proyecto_id: "PR-2", permite_publicar: false });
    expect(await repo.publicar("PR-2", true)).toBe(false);
  });
});

describe("versión en inglés", () => {
  it("sin IA ofrece WhatsApp en inglés en vez del flujo guiado en español", async () => {
    const { Enrutador } = await import("../src/chat/enrutador");
    const { nuevaSesion } = await import("../src/chat/sesion");
    const s = nuevaSesion();
    s.datos.idioma = "en";
    const r = await new Enrutador({ responder: async () => { throw new Error("no debe usarse"); } } as never).responder(s, "");
    expect(r.mensajes[0]).toContain("Hi there");
    expect(r.mensajes[1]).toContain("https://wa.me/");
  });

  it("las instrucciones de la IA piden responder en inglés", async () => {
    const { instrucciones, saludo } = await import("../src/chat/llm/prompt");
    expect(instrucciones("Sofía", new Date(), "en")).toContain("SIEMPRE en inglés");
    expect(instrucciones("Sofía", new Date())).not.toContain("SIEMPRE en inglés");
    expect(saludo("Sofía", "en")).toBe("Hi there! 👋 This is Sofía from CreaThor. How can I help you today?");
  });
});
