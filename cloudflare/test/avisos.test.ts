import { describe, expect, it } from "vitest";

import type { Canal } from "../src/avisos/canal";
import { formatear } from "../src/avisos/formateador";
import { aWinAnsi, generarPdf } from "../src/avisos/pdf";
import { Procesador } from "../src/avisos/procesador";
import type { RegistroIdempotencia } from "../src/datos/avisos";
import { crearEvento } from "../src/dominio/eventos";

const COTIZACION = crearEvento("cotizacion.generada", "W-abc", {
  cotizacion_id: "C-1234",
  servicio_nombre: "HotelOS",
  precio_min_cop: 4_200_000,
  precio_max_cop: 5_040_000,
  semanas: 7,
  reglas_aplicadas: ["P01: +20 % por integración con pasarela de pagos", "P20: recargos ≥ 50 %"],
  requiere_revision_humana: true,
});

class CanalFalso implements Canal {
  nombre = "falso";
  textos: string[] = [];
  documentos: string[] = [];
  async enviar(t: string) {
    this.textos.push(t);
  }
  async enviarDocumento(n: string) {
    this.documentos.push(n);
  }
}

const registroEnMemoria = () => {
  const ids = new Set<string>();
  return { yaProcesado: async (id: string) => ids.has(id), marcar: async (id: string) => void ids.add(id) } as unknown as RegistroIdempotencia;
};

describe("avisos al ingeniero", () => {
  it("formatea la cotización con el rango y las reglas", () => {
    const t = formatear(COTIZACION)!;
    expect(t).toContain("HotelOS: $4.200.000 – $5.040.000 COP");
    expect(t).toContain("⚠️ Requiere tu revisión");
  });

  it("envía texto y PDF una sola vez aunque el evento se repita", async () => {
    const canal = new CanalFalso();
    const p = new Procesador(canal, registroEnMemoria());
    await p.manejar(COTIZACION);
    await p.manejar(COTIZACION);
    expect(canal.textos).toHaveLength(1);
    expect(canal.documentos).toEqual(["cotizacion-C-1234.pdf"]);
  });

  it("si el PDF falla, el reintento no repite el texto", async () => {
    const canal = new CanalFalso();
    let fallar = true;
    canal.enviarDocumento = async (n: string) => {
      if (fallar) throw new Error("límite de CPU");
      canal.documentos.push(n);
    };
    const p = new Procesador(canal, registroEnMemoria());
    await expect(p.manejar(COTIZACION)).rejects.toThrow();
    fallar = false;
    await p.manejar(COTIZACION);
    expect([canal.textos.length, canal.documentos.length]).toEqual([1, 1]);
  });

  it("genera un PDF válido y rápido", async () => {
    const inicio = performance.now();
    const pdf = await generarPdf(COTIZACION);
    const ms = performance.now() - inicio;
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(5000);
    console.log(`PDF: ${pdf.byteLength} bytes en ${ms.toFixed(1)} ms`);
  });

  it("limpia caracteres que la fuente no tiene", () => {
    expect(aWinAnsi("≥ 50 % → ok 🔥 ñandú – “sí”")).toBe(">= 50 % -> ok  ñandú – “sí”");
  });
});
