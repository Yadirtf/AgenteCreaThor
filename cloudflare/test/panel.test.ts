import { describe, expect, it } from "vitest";

import { COOKIE, DURACION_MS, claveCorrecta, firmar, leerCookie, verificar } from "../src/admin/sesion";
import { Bandeja } from "../src/datos/bandeja";
import { cotizacionPorEnlace } from "../src/datos/cotizaciones";
import { RepositorioLeads } from "../src/datos/leads";
import { nuevoLead } from "../src/dominio/crm";
import { avanzar } from "../src/dominio/etapas";
import { explicacionCliente, nombrePdf, tokenSeguro } from "../src/dominio/texto";
import { Rutas } from "../src/http/rutas";
import { html } from "../src/publico/plantilla";
import { crearD1 } from "./d1";

const CLAVE = "una-clave-muy-larga";

describe("sesión del administrador", () => {
  it("firma y verifica; rechaza tokens alterados, vencidos o de otra clave", async () => {
    const ahora = Date.now();
    const token = await firmar(CLAVE, ahora);
    expect(await verificar(CLAVE, token, ahora)).toBe(true);
    expect(await verificar("otra-clave-muy-larga", token, ahora)).toBe(false);
    expect(await verificar(CLAVE, token.replace(/.$/, (c) => (c === "A" ? "B" : "A")), ahora)).toBe(false);
    expect(await verificar(CLAVE, token, ahora + DURACION_MS + 1)).toBe(false);
    expect(await verificar(CLAVE, "basura", ahora)).toBe(false);
  });

  it("compara la clave y lee la cookie", async () => {
    expect(await claveCorrecta(CLAVE, CLAVE)).toBe(true);
    expect(await claveCorrecta("una-clave-muy-larg", CLAVE)).toBe(false);
    const req = new Request("https://x.dev", { headers: { Cookie: `a=1; ${COOKIE}=abc.def; b=2` } });
    expect(leerCookie(req)).toBe("abc.def");
  });
});

describe("piezas compartidas", () => {
  it("las plantillas escapan todo lo interpolado", () => {
    const peligroso = `<script>alert("x")</script>`;
    expect(html`<p>${peligroso}</p>`.valor).toBe("<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>");
    expect(html`<ul>${["a", "<b>"].map((x) => html`<li>${x}</li>`)}</ul>`.valor).toBe("<ul><li>a</li><li>&lt;b&gt;</li></ul>");
  });

  it("el enrutador extrae parámetros y respeta el método", async () => {
    const r = new Rutas().agregar("GET", "/c/:token/:archivo", ({ params }) => new Response(`${params.token}|${params.archivo}`));
    const env = {} as never;
    const ctx = {} as never;
    expect(await (await r.resolver(new Request("https://x.dev/c/abc/f.pdf"), env, ctx))!.text()).toBe("abc|f.pdf");
    expect(await r.resolver(new Request("https://x.dev/c/abc/f.pdf", { method: "POST" }), env, ctx)).toBeNull();
    expect(await r.resolver(new Request("https://x.dev/c/abc"), env, ctx)).toBeNull();
  });

  it("textos para el cliente", () => {
    expect(tokenSeguro()).toMatch(/^[0-9a-f]{32}$/);
    expect(nombrePdf("C-1a2b")).toBe("CreaThor-C-1a2b.pdf");
    expect(explicacionCliente("P01: +20 % por pagos")).toBe("+20 % por pagos");
  });

  it("el agente no saca a un cliente de una etapa que decidió el ingeniero", () => {
    expect(avanzar("cotizado", "cita_agendada")).toBe("cita_agendada");
    expect(avanzar("ganado", "cita_agendada")).toBe("ganado");
    expect(avanzar("negociacion", "escalado")).toBe("negociacion");
    expect(avanzar("perdido", "cita_agendada")).toBe("cita_agendada");
  });
});

async function sembrar() {
  const db = crearD1();
  const repo = new RepositorioLeads(db);
  await repo.guardar(nuevoLead({ id: "W-aaaaaaaaaa", nombre: "Ana María Rojas", negocio: "Restaurante 50%", consentimiento_datos: true }));
  await repo.guardar({ ...nuevoLead({ id: "W-bbbbbbbbbb", nombre: "Carlos", canal: "whatsapp", consentimiento_datos: true }), etapa: "cotizado" });
  const enlace = tokenSeguro();
  await repo.guardarCotizacion({
    id: "C-1", lead_id: "W-aaaaaaaaaa", servicio_id: "app-android", servicio_nombre: "App Android", precio_min_cop: 4_000_000,
    precio_max_cop: 4_800_000, semanas: 8, reglas_aplicadas: ["P01: +20 % por pagos"], advertencias: [], requiere_revision_humana: false, enlace,
  });
  await db.prepare("INSERT INTO sesiones (id, datos, actualizada) VALUES (?, ?, ?)").bind(
    "aaaaaaaaaa0000", JSON.stringify({ transcripcion: [{ de: "cliente", texto: "hola", en: 1 }] }), Date.now(),
  ).run();
  return { db, enlace };
}

describe("bandeja de clientes (SQL real)", () => {
  it("filtra por etapa y cuenta el embudo sin perder los demás contadores", async () => {
    const { db } = await sembrar();
    const p = await new Bandeja(db).listar({ etapa: "cotizado" });
    expect(p.leads.map((l) => l.id)).toEqual(["W-bbbbbbbbbb"]);
    expect(p.total).toBe(1);
    expect(p.conteos.nuevo).toBe(1);
    expect(p.conteos.cotizado).toBe(1);
  });

  it("busca literal: «%» no es un comodín", async () => {
    const { db } = await sembrar();
    const b = new Bandeja(db);
    expect((await b.listar({ q: "50%" })).leads.map((l) => l.nombre)).toEqual(["Ana María Rojas"]);
    expect((await b.listar({ q: "%" })).leads.map((l) => l.nombre)).toEqual(["Ana María Rojas"]);
    expect((await b.listar({ canal: "whatsapp" })).leads.map((l) => l.nombre)).toEqual(["Carlos"]);
  });

  it("arma la ficha con cotizaciones, notas y conversación", async () => {
    const { db } = await sembrar();
    const b = new Bandeja(db);
    expect(await b.agregarNota("W-aaaaaaaaaa", "  llamar el lunes  ")).toMatchObject({ texto: "llamar el lunes" });
    expect(await b.agregarNota("W-noexiste", "x")).toBeNull();
    expect(await b.cambiarEtapa("W-aaaaaaaaaa", "ganado")).toBe(true);
    const f = (await b.ficha("W-aaaaaaaaaa"))!;
    expect(f.lead.etapa).toBe("ganado");
    expect(f.cotizaciones[0]).toMatchObject({ id: "C-1", servicio_nombre: "App Android" });
    expect(f.notas).toHaveLength(1);
    expect(f.conversacion).toEqual([{ de: "cliente", texto: "hola", en: 1 }]);
  });

  it("la cotización pública se lee por enlace y muestra solo el primer nombre", async () => {
    const { db, enlace } = await sembrar();
    expect(await cotizacionPorEnlace(db, enlace)).toMatchObject({ id: "C-1", nombre_cliente: "Ana" });
    expect(await cotizacionPorEnlace(db, "f".repeat(32))).toBeNull();
    expect(await cotizacionPorEnlace(db, "' OR 1=1 --")).toBeNull();
  });

  it("borrar al cliente elimina todo, incluido su enlace público (Ley 1581)", async () => {
    const { db, enlace } = await sembrar();
    const b = new Bandeja(db);
    await b.agregarNota("W-aaaaaaaaaa", "nota");
    await b.borrarTodo("W-aaaaaaaaaa");
    expect(await b.ficha("W-aaaaaaaaaa")).toBeNull();
    expect(await cotizacionPorEnlace(db, enlace)).toBeNull();
    expect(await db.prepare("SELECT COUNT(*) AS n FROM sesiones").first()).toEqual({ n: 0 });
    expect((await b.listar({})).total).toBe(1);
  });
});
