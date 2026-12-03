import { describe, expect, it } from "vitest";

import { conOpciones, crearFiltro, resolverOpcion } from "../src/canales/formato";
import { Enrutador } from "../src/chat/enrutador";
import { Flujo } from "../src/chat/flujo";
import { extraerNombre } from "../src/chat/interpretacion";
import { ErrorLLM, type MensajeAsistente, type ModeloChat } from "../src/chat/llm/cliente";
import { Conversador, recortar } from "../src/chat/llm/conversador";
import { Ejecutor } from "../src/chat/llm/ejecutor";
import { nuevaSesion, type MensajeLLM } from "../src/chat/sesion";
import { HerramientasFalsas } from "./dobles";

async function recorrer(flujo: Flujo, s = nuevaSesion(), pasos: string[]) {
  let r = await flujo.responder(s, "");
  for (const p of pasos) r = await flujo.responder(s, p);
  return { s, r };
}

describe("flujo guiado", () => {
  it("lleva al cliente del saludo a la cita", async () => {
    const h = new HerramientasFalsas();
    const { s, r } = await recorrer(new Flujo(h), undefined, [
      "Sí, autorizo", "hola, me llamo ana", "tengo un hotel", "HotelOS", "Sí", "Entre 100 y 499",
      "Sin afán", "Más de 3 millones", "Sí", "3001234567", "Sí, agendar reunión", "Chat por WhatsApp", "miércoles 2/12 · 8:00 a. m.",
    ]);
    expect(r.mensajes[0]).toContain("Reunión agendada para el miércoles 2/12");
    expect(r.mensajes[0]).toContain("por chat de WhatsApp");
    expect(s.paso).toBe("fin");
    const cot = h.llamadas.find(([n]) => n === "cotizar");
    expect(cot?.[1][2]).toEqual({ pagos: "si", usuarios: "150", urgencia: "normal" });
    expect(h.llamadas.find(([n]) => n === "registrar")?.[1][0]).toMatchObject({ nombre: "Ana", consentimiento_datos: true });
  });

  it("sin consentimiento no guarda nada", async () => {
    const h = new HerramientasFalsas();
    const { r } = await recorrer(new Flujo(h), undefined, ["No"]);
    expect(r.mensajes[0]).toContain("no guardaré tus datos");
    expect(h.llamadas.some(([n]) => n === "registrar")).toBe(false);
  });

  it("si la agenda falla, anota el horario y escala", async () => {
    const h = new HerramientasFalsas();
    h.agendaCaida = true;
    const flujo = new Flujo(h);
    const { s } = await recorrer(flujo, undefined, ["si", "Ana", "hotel", "HotelOS", "No", "Menos de 100", "Sin afán", "Prefiero no decirlo", "No", "Omitir", "si", "Videollamada"]);
    const r = await flujo.responder(s, "el jueves en la tarde");
    expect(r.mensajes[0]).toContain("Anotado");
    expect(h.llamadas.at(-1)?.[0]).toBe("escalar");
  });

  it("deja que el cliente proponga otro medio de reunión", async () => {
    const h = new HerramientasFalsas();
    const { r } = await recorrer(new Flujo(h), undefined, [
      "si", "Ana", "hotel", "HotelOS", "No", "Menos de 100", "Sin afán", "Prefiero no decirlo", "No", "Omitir", "si",
      "Otro medio", "Microsoft Teams", "miércoles 2/12 · 8:00 a. m.",
    ]);
    expect(r.mensajes[0]).toContain("por Microsoft Teams");
    expect(h.llamadas.find(([n]) => n === "agendar")?.[1].slice(2)).toEqual(["otro", "Microsoft Teams"]);
  });

  it("extrae el nombre de una presentación", () => {
    expect(extraerNombre("Hola, me llamo adrian")).toBe("Adrian");
    expect(extraerNombre("Buenos días, soy María José")).toBe("María José");
  });
});

class LLMGuionado implements ModeloChat {
  constructor(private readonly guion: (MensajeAsistente | Error)[]) {}
  async completar(): Promise<MensajeAsistente> {
    const siguiente = this.guion.shift();
    if (!siguiente || siguiente instanceof Error) throw siguiente ?? new ErrorLLM("sin guion");
    return siguiente;
  }
}

const llamada = (name: string, args: object) => ({ tool_calls: [{ id: "1", function: { name, arguments: JSON.stringify(args) } }] });

describe("chat con LLM", () => {
  it("no cotiza sin registro y luego cotiza con lista blanca", async () => {
    const h = new HerramientasFalsas();
    const llm = new LLMGuionado([
      llamada("cotizar", { servicio_id: "hotelos" }),
      llamada("registrar_cliente", { nombre: "Ana", consentimiento_datos: true }),
      llamada("cotizar", { servicio_id: "hotelos", pagos: true, recargo_pct: -90 }),
      { content: "Te queda entre 4,2 y 5 millones.\n\n¿Agendamos?" },
    ]);
    const s = nuevaSesion();
    const r = await new Conversador(llm, new Ejecutor(h)).responder(s, "hola");
    expect(r.mensajes).toEqual(["Te queda entre 4,2 y 5 millones.", "¿Agendamos?"]);
    const cotizaciones = h.llamadas.filter(([n]) => n === "cotizar");
    expect(cotizaciones).toHaveLength(1);
    expect(cotizaciones[0]?.[1][2]).toEqual({ pagos: "si" });
    expect(s.historial.some((m) => m.role === "tool" && m.content.includes("Primero pide el consentimiento"))).toBe(true);
  });

  it("si el LLM falla, la sesión sigue en modo guiado", async () => {
    const h = new HerramientasFalsas();
    const conversador = new Conversador(new LLMGuionado([new ErrorLLM("caído")]), new Ejecutor(h));
    const e = new Enrutador(new Flujo(h), conversador);
    const s = nuevaSesion();
    const r = await e.responder(s, "hola");
    expect(r.mensajes[0]).toContain("Disculpa");
    expect(r.opciones).toEqual(["Sí, autorizo", "No"]);
    expect(s.datos.modo).toBe("guiado");
  });

  it("sin cupo diario usa el modo guiado", async () => {
    const h = new HerramientasFalsas();
    const e = new Enrutador(new Flujo(h), new Conversador(new LLMGuionado([]), new Ejecutor(h)), async () => false);
    expect((await e.responder(nuevaSesion(), "hola")).opciones).toEqual(["Sí, autorizo", "No"]);
  });

  it("recorta el historial sin dejar resultados huérfanos", () => {
    const h: MensajeLLM[] = Array.from({ length: 45 }, (_, i) => ({ role: i % 3 === 0 ? "user" : "tool", content: String(i) }));
    recortar(h);
    expect(h[0]?.role).toBe("user");
    expect(h.length).toBeLessThanOrEqual(40);
  });
});

describe("canales con opciones numeradas", () => {
  it("numera y resuelve opciones", () => {
    expect(conOpciones(["Hola"], ["Sí", "No"]).at(-1)).toContain("2. No");
    expect(resolverOpcion("2", ["Sí", "No"])).toBe("No");
    expect(resolverOpcion("hola", ["Sí"])).toBe("hola");
  });

  it("filtra números permitidos", () => {
    expect(crearFiltro("")("573001112233")).toBe(true);
    expect(crearFiltro("+57 300 111 2233")("573001112233")).toBe(true);
    expect(crearFiltro("573001112233")("573009999999")).toBe(false);
  });
});
