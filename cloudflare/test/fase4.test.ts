import { describe, expect, it } from "vitest";

import { comandoIngeniero, separar } from "../src/asistente/comandos";
import { textoFicha } from "../src/asistente/ficha_texto";
import { prepararReuniones } from "../src/asistente/preparacion";
import { botonesSeguimiento, mensajeRecordatorio, numeroWhatsapp } from "../src/asistente/recordatorio";
import { revisar } from "../src/admin/salud";
import type { Boton, Canal } from "../src/avisos/canal";
import { Seguidor } from "../src/avisos/seguimiento";
import { nuevaSesion, anotar } from "../src/chat/sesion";
import { Auditoria } from "../src/datos/auditoria";
import { AgendaSeguimientos, RegistroIdempotencia } from "../src/datos/avisos";
import { Bandeja } from "../src/datos/bandeja";
import { RepositorioCitas } from "../src/datos/citas";
import { RepositorioLeads } from "../src/datos/leads";
import { RepositorioSesiones } from "../src/datos/sesiones";
import { nuevoLead } from "../src/dominio/crm";
import { aCsv, celda } from "../src/dominio/csv";
import type { Env } from "../src/entorno";
import { crearD1 } from "./d1";

const SITIO = "https://mi.creathor.workers.dev";
const SESION = "c0ffee1234" + "0".repeat(22);
const LEAD = "W-c0ffee1234";

class CanalFalso implements Canal {
  nombre = "falso";
  enviados: { texto: string; botones: Boton[][] }[] = [];
  async enviar(texto: string, botones: Boton[][] = []) {
    this.enviados.push({ texto, botones });
  }
  async enviarDocumento() {}
}

async function conCliente(db = crearD1(), extra: Record<string, unknown> = {}) {
  const lead = nuevoLead({ id: LEAD, nombre: "Ana María Ruiz", telefono: "3184750620", necesidad: "App de pedidos para mi panadería", consentimiento_datos: true, ...extra });
  lead.ultima_cotizacion = { servicio_nombre: "App Android", precio_min_cop: 4_000_000, precio_max_cop: 5_000_000, enlace: "abc123" };
  await new RepositorioLeads(db).guardar(lead);
  return db;
}

describe("exportar a CSV", () => {
  it("neutraliza fórmulas pero deja los teléfonos", () => {
    expect(celda("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(celda("@SUMA")).toBe("'@SUMA");
    expect(celda("+57 318 475 0620")).toBe("+57 318 475 0620");
    expect(celda("uno; dos")).toBe('"uno; dos"');
    expect(celda(true)).toBe("sí");
  });

  it("arma el archivo con BOM para Excel", () => {
    const csv = aCsv([{ titulo: "Nombre", valor: (x: string) => x }], ["Ana"]);
    expect(csv).toBe("﻿Nombre\r\nAna\r\n");
  });

  it("exporta con los filtros y deja rastro en la auditoría", async () => {
    const db = await conCliente();
    const bandeja = new Bandeja(db);
    expect((await bandeja.exportar({ q: "panadería" })).map((l) => l.id)).toEqual([LEAD]);
    expect(await bandeja.exportar({ etapa: "ganado" })).toEqual([]);
    const auditoria = new Auditoria(db);
    await auditoria.registrar("exportar_clientes", "1 clientes");
    expect((await auditoria.recientes()).map((r) => r.accion)).toEqual(["exportar_clientes"]);
  });
});

describe("comandos de Telegram", () => {
  it("separa el comando aunque traiga el nombre del bot", () => {
    expect(separar("/lead@CreaThorBot  Ana ")).toEqual(["lead", "Ana"]);
    expect(separar("hola")).toEqual(["", ""]);
  });

  it("/lead busca por nombre y muestra la ficha", async () => {
    const db = await conCliente();
    const texto = await comandoIngeniero(db, "/lead ana", SITIO);
    expect(texto).toContain("Ana María Ruiz");
    expect(texto).toContain("App Android");
    expect(texto).toContain(`${SITIO}/admin/#/clientes/${LEAD}`);
    expect(await comandoIngeniero(db, "/lead Pedro", SITIO)).toContain("No encontré");
  });

  it("/nota guarda en la ficha y lo desconocido muestra la ayuda", async () => {
    const db = await conCliente();
    expect(await comandoIngeniero(db, `/nota ${LEAD} Quiere arrancar en enero`, SITIO)).toContain("guardada");
    expect((await new Bandeja(db).ficha(LEAD))?.notas[0]?.texto).toBe("Quiere arrancar en enero");
    expect(await comandoIngeniero(db, "/nota", SITIO)).toContain("Así:");
    expect(await comandoIngeniero(db, "/start", SITIO)).toContain("/hoy");
  });
});

describe("preparación de reunión", () => {
  it("manda la ficha una vez, una hora antes", async () => {
    const db = await conCliente();
    const s = nuevaSesion(SESION);
    anotar(s, "Necesito que los clientes paguen en línea", ["Claro"]);
    await new RepositorioSesiones(db).guardar(s);
    const ahora = new Date("2026-12-07T14:00:00Z");
    const citas = new RepositorioCitas(db);
    await citas.reservar({ id: "A-1", lead_id: LEAD, inicio: new Date("2026-12-07T15:00:00Z"), modalidad: "videollamada", estado: "agendada", notas: "" });
    await citas.reservar({ id: "A-2", lead_id: LEAD, inicio: new Date("2026-12-07T17:00:00Z"), modalidad: "videollamada", estado: "agendada", notas: "" });
    const canal = new CanalFalso();
    const registro = new RegistroIdempotencia(db);
    expect(await prepararReuniones(db, canal, registro, ahora, SITIO)).toBe(1);
    expect(await prepararReuniones(db, canal, registro, ahora, SITIO)).toBe(0);
    expect(canal.enviados[0]?.texto).toContain("A las 10:00 a. m. te reúnes con Ana María Ruiz por videollamada");
    expect(canal.enviados[0]?.texto).toContain("paguen en línea");
  });

  it("la ficha corta no se desborda", async () => {
    const db = await conCliente(crearD1(), { necesidad: "x".repeat(900) });
    const ficha = (await new Bandeja(db).ficha(LEAD))!;
    expect(textoFicha(ficha, SITIO).length).toBeLessThan(800);
  });
});

describe("seguimiento al cliente", () => {
  const env = (db: D1Database) => ({ DB: db }) as Env;

  it("redacta un mensaje corto con los enlaces", () => {
    const m = mensajeRecordatorio({ nombre: "Ana María", telefono: "", servicio: "App Android", enlace: "abc" }, SITIO);
    expect(m).toContain("Hola, Ana 👋");
    expect(m).toContain(`${SITIO}/agendar.html`);
    expect(m).toContain(`${SITIO}/c/abc`);
    expect(numeroWhatsapp("318 475 0620")).toBe("573184750620");
    expect(numeroWhatsapp("+57 318 475 0620")).toBe("573184750620");
  });

  it("si llegó por la web ofrece WhatsApp con el mensaje listo", async () => {
    const db = await conCliente();
    const botones = (await botonesSeguimiento(env(db), LEAD, SITIO)).flat();
    expect(botones[0]).toMatchObject({ url: expect.stringMatching(/^https:\/\/wa\.me\/573184750620\?text=Hola/) });
  });

  it("si llegó por Telegram ofrece escribirle desde el aviso", async () => {
    const db = await conCliente();
    const s = nuevaSesion(SESION);
    s.datos = { canal: "telegram", contacto: "998877" };
    await new RepositorioSesiones(db).guardar(s, Date.now() - 3 * 86_400_000); // caducada: igual sirve
    const botones = (await botonesSeguimiento(env(db), LEAD, SITIO)).flat();
    expect(botones[0]).toEqual({ texto: "✉️ Escribirle por Telegram", dato: `rec:${LEAD}` });
  });

  it("el aviso de seguimiento lleva los botones", async () => {
    const db = crearD1();
    const canal = new CanalFalso();
    const agenda = new AgendaSeguimientos(db);
    await agenda.programar(LEAD, 0, { servicio: "App Android", cotizacion_id: "C-1" }, 1);
    const boton: Boton[][] = [[{ texto: "A", dato: "rec:x" }], [{ texto: "Ficha", url: SITIO }]];
    await new Seguidor(agenda, canal, 1000, () => 5000, async () => boton).revisar();
    expect(canal.enviados[0]?.botones).toEqual(boton);
    expect(canal.enviados[0]?.texto).toContain("¿Le escribo de tu parte?");
  });
});

describe("estado del sistema", () => {
  it("explica lo que falta configurar", async () => {
    const piezas = await revisar({ DB: crearD1() } as Env);
    const por = Object.fromEntries(piezas.map((p) => [p.id, p.estado]));
    expect(por).toEqual({ telegram: "apagado", ia: "apagado", cron: "aviso", whatsapp: "apagado" });
  });

  it("marca el cron atrasado", async () => {
    const db = crearD1();
    const ahora = Date.parse("2026-12-07T15:00:00Z");
    await db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('cron_ultimo', ?)").bind(JSON.stringify({ en: "2026-12-07T10:00:00Z", ok: true })).run();
    const cron = (await revisar({ DB: db } as Env, ahora)).find((p) => p.id === "cron");
    expect(cron?.estado).toBe("error");
  });
});
