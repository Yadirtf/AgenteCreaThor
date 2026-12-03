// PDF de la cotización orientativa con la marca CreaThor (azul marino + dorado).
// Se adjunta al aviso por Telegram y está redactado para reenviarse tal cual al cliente.
// pdf-lib con fuentes estándar (Helvetica, WinAnsi) y el emblema en JPEG: poca CPU.
import { PDFDocument, type PDFFont, type PDFPage, StandardFonts, rgb } from "pdf-lib";

import type { Evento } from "../dominio/eventos";
import { fechaLarga, fechaYHora } from "../dominio/fechas";
import { explicacionCliente, formatearCop } from "../dominio/texto";
import { EMBLEMA_JPG_BASE64 } from "./emblema";

type Color = ReturnType<typeof rgb>;
const c = (r: number, g: number, b: number): Color => rgb(r / 255, g / 255, b / 255);
const MARINO = c(10, 22, 51);
const MARINO_SUAVE = c(23, 48, 111);
const ORO = c(242, 178, 58);
const ORO_OSCURO = c(217, 149, 29);
const TINTA = c(13, 26, 58);
const TINTA_SUAVE = c(74, 86, 117);
const FONDO_SUAVE = c(244, 246, 251);
const BORDE = c(225, 230, 240);
const BLANCO = c(255, 255, 255);
const CLARO = c(200, 208, 228);

const MM = 72 / 25.4;
const ANCHO = 210;
const ALTO = 297;
const MARGEN = 18;
const LIMITE_INFERIOR = ALTO - 24;

const PASOS = [
  "Agendamos una reunión corta, por el medio que prefieras, para conocer tu proyecto a fondo.",
  "Confirmamos juntos el alcance, las funcionalidades y las fechas de entrega.",
  "Te enviamos la propuesta formal con el valor final y el plan de trabajo.",
];
const REEMPLAZOS: Record<string, string> = { "≥": ">=", "≤": "<=", "→": "->", "✓": "-", "✔": "-" };
const WINANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

/** Las fuentes estándar solo tienen WinAnsi: se reemplazan o quitan los demás símbolos. */
export function aWinAnsi(texto: string): string {
  let r = "";
  for (const ch of texto) {
    const rep = REEMPLAZOS[ch];
    if (rep !== undefined) r += rep;
    else if ((ch.codePointAt(0) ?? 0) <= 0xff || WINANSI_EXTRA.has(ch)) r += ch;
  }
  return r.replace(/[\u0000-\u0009\u000b-\u001f]/g, "");
}

/** Divide un texto en líneas que caben en `ancho` milímetros. */
function envolver(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
  const lineas: string[] = [];
  for (const parrafo of aWinAnsi(texto).split("\n")) {
    const espacio = fuente.widthOfTextAtSize(" ", tamano) / MM;
    let actual = "";
    let anchoActual = 0;
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const w = fuente.widthOfTextAtSize(palabra, tamano) / MM;
      if (actual && anchoActual + espacio + w > ancho) {
        lineas.push(actual);
        actual = palabra;
        anchoActual = w;
      } else {
        anchoActual += (actual ? espacio : 0) + w;
        actual = actual ? `${actual} ${palabra}` : palabra;
      }
    }
    lineas.push(actual);
  }
  return lineas;
}

let emblemaEnCache: Uint8Array | null = null;
function bytesEmblema(): Uint8Array {
  if (!emblemaEnCache) {
    const binario = atob(EMBLEMA_JPG_BASE64);
    emblemaEnCache = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) emblemaEnCache[i] = binario.charCodeAt(i);
  }
  return emblemaEnCache;
}

const semanas = (v: unknown) => {
  const n = Number.parseInt(String(v), 10);
  return Number.isNaN(n) ? "por definir" : n === 1 ? "1 semana" : `${n} semanas`;
};

/** Lienzo con coordenadas en milímetros desde arriba (como FPDF) y salto de página automático. */
class Lienzo {
  pagina!: PDFPage;
  y = MARGEN;
  paginas: PDFPage[] = [];

  constructor(
    private readonly doc: PDFDocument,
    readonly normal: PDFFont,
    readonly negrita: PDFFont,
    readonly cursiva: PDFFont,
  ) {
    this.nuevaPagina();
  }

  nuevaPagina(): void {
    this.pagina = this.doc.addPage([ANCHO * MM, ALTO * MM]);
    this.paginas.push(this.pagina);
    this.y = MARGEN;
  }

  rect(x: number, y: number, w: number, h: number, relleno: Color, borde?: Color): void {
    this.pagina.drawRectangle({
      x: x * MM,
      y: (ALTO - y - h) * MM,
      width: w * MM,
      height: h * MM,
      color: relleno,
      ...(borde ? { borderColor: borde, borderWidth: 0.3 * MM } : {}),
    });
  }

  linea(x1: number, x2: number, y: number, color: Color, grosor: number): void {
    this.pagina.drawLine({ start: { x: x1 * MM, y: (ALTO - y) * MM }, end: { x: x2 * MM, y: (ALTO - y) * MM }, color, thickness: grosor * MM });
  }

  /** Escribe una línea con su línea base a `alto` mm por debajo de y. */
  texto(t: string, x: number, y: number, fuente: PDFFont, tamano: number, color: Color): void {
    this.pagina.drawText(aWinAnsi(t), { x: x * MM, y: (ALTO - y) * MM - tamano * 0.8, size: tamano, font: fuente, color });
  }

  /** Párrafo envuelto que avanza `y`; salta de página si no cabe. */
  parrafo(t: string, alto: number, fuente: PDFFont, tamano: number, color: Color, x = MARGEN, ancho = ANCHO - 2 * MARGEN): void {
    for (const l of envolver(t, fuente, tamano, ancho)) {
      if (this.y + alto > LIMITE_INFERIOR) this.nuevaPagina();
      this.texto(l, x, this.y + (alto - tamano * 0.3528) / 2, fuente, tamano, color);
      this.y += alto;
    }
  }

  titulo(t: string): void {
    this.y += 4;
    if (this.y + 20 > LIMITE_INFERIOR) this.nuevaPagina();
    this.texto(t, MARGEN, this.y + 1.5, this.negrita, 12, MARINO);
    this.y += 7;
    this.linea(MARGEN, MARGEN + 18, this.y, ORO, 0.6);
    this.y += 3;
  }
}

export async function generarPdf(e: Evento, ahora?: Date): Promise<Uint8Array> {
  const d = e.datos;
  const momento = ahora ?? new Date(e.ocurrido_en);
  const numero = String(d.cotizacion_id || "-");
  const doc = await PDFDocument.create();
  doc.setTitle(aWinAnsi(`Cotización ${numero} · CreaThor`));
  doc.setAuthor("CreaThor");
  const [normal, negrita, cursiva] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.HelveticaOblique),
  ]);
  const emblema = await doc.embedJpg(bytesEmblema());
  const p = new Lienzo(doc, normal, negrita, cursiva);

  // Encabezado
  p.rect(0, 0, ANCHO, 40, MARINO);
  p.rect(0, 40, ANCHO, 1.6, ORO);
  p.pagina.drawImage(emblema, { x: 18 * MM, y: (ALTO - 9 - 22) * MM, width: 22 * MM, height: 22 * MM });
  const x = 45;
  p.texto("Crea", x, 13, negrita, 22, BLANCO);
  p.texto("Thor", x + negrita.widthOfTextAtSize("Crea", 22) / MM, 13, negrita, 22, ORO);
  p.texto("Ingeniería de software segura", x, 24, normal, 9, CLARO);
  const derecha = (t: string, y: number, f: PDFFont, s: number, col: Color) =>
    p.texto(t, ANCHO - MARGEN - f.widthOfTextAtSize(aWinAnsi(t), s) / MM, y, f, s, col);
  derecha("COTIZACIÓN", 12, negrita, 13, ORO);
  derecha(`N.° ${numero}`, 19, normal, 9, BLANCO);
  derecha(fechaLarga(momento), 24, normal, 9, BLANCO);
  p.y = 50;

  p.parrafo(`Emitida el ${fechaYHora(momento)} · Referencia del cliente: ${e.lead_id}`, 5, normal, 8.5, TINTA_SUAVE);
  p.y += 4;
  p.parrafo("¡Hola! Gracias por confiar en CreaThor.", 8, negrita, 14, MARINO);
  p.parrafo(
    "Con base en lo que nos contaste sobre tu proyecto, preparamos esta cotización orientativa para que tengas una idea clara de la inversión y del tiempo que tomaría hacerlo realidad. Aquí te explicamos, punto por punto, cómo llegamos a este valor.",
    5.6, normal, 10.5, TINTA,
  );
  p.y += 5;

  // Resumen en tres columnas
  const y = p.y;
  const ancho = ANCHO - 2 * MARGEN;
  p.rect(MARGEN, y, ancho, 34, FONDO_SUAVE, BORDE);
  p.rect(MARGEN, y, 1.8, 34, ORO);
  const col = (ancho - 8) / 3;
  const columnas: [string, string][] = [
    ["SERVICIO", String(d.servicio_nombre || d.servicio || "Desarrollo a la medida")],
    ["INVERSIÓN ESTIMADA", `${formatearCop(d.precio_min_cop)} a ${formatearCop(d.precio_max_cop)}`],
    ["TIEMPO ESTIMADO", semanas(d.semanas)],
  ];
  columnas.forEach(([etiqueta, valor], i) => {
    const cx = 24 + i * col;
    p.texto(etiqueta, cx, y + 7.5, negrita, 7.5, TINTA_SUAVE);
    let yy = y + 13;
    for (const l of envolver(valor, negrita, i ? 12 : 11, col - 4)) {
      p.texto(l, cx, yy, negrita, i ? 12 : 11, i === 1 ? ORO_OSCURO : MARINO);
      yy += 6;
    }
    if (i === 1) p.texto("pesos colombianos (COP)", cx, yy, normal, 8, TINTA_SUAVE);
  });
  p.y = y + 40;

  p.titulo("¿Cómo calculamos este valor?");
  const reglas = Array.isArray(d.reglas_aplicadas) && d.reglas_aplicadas.length ? d.reglas_aplicadas.map((r) => explicacionCliente(String(r))) : ["Precio base del catálogo, sin ajustes adicionales."];
  for (const regla of reglas) {
    if (p.y + 6 > LIMITE_INFERIOR) p.nuevaPagina();
    p.pagina.drawCircle({ x: 19.9 * MM, y: (ALTO - p.y - 2.8) * MM, size: 0.9 * MM, color: ORO });
    p.parrafo(regla, 5.6, normal, 10, TINTA, 24, ANCHO - MARGEN - 24);
    p.y += 0.8;
  }
  if (d.requiere_revision_humana) {
    p.y += 1;
    p.parrafo(
      "Por las características de tu proyecto, uno de nuestros ingenieros revisará personalmente esta estimación antes de confirmarla.",
      5.2, cursiva, 9.5, MARINO_SUAVE,
    );
  }

  p.titulo("Próximos pasos");
  PASOS.forEach((paso, i) => {
    if (p.y + 6 > LIMITE_INFERIOR) p.nuevaPagina();
    p.texto(`${i + 1}.`, MARGEN, p.y + 1.2, negrita, 10, ORO_OSCURO);
    p.parrafo(paso, 5.6, normal, 10, TINTA, MARGEN + 7, ANCHO - 2 * MARGEN - 7);
    p.y += 0.8;
  });

  p.y += 5;
  p.parrafo("Será un gusto acompañarte en este proyecto. ¡Hablemos pronto!", 5.6, normal, 10.5, TINTA);
  p.parrafo("Equipo CreaThor", 6, negrita, 10.5, MARINO);
  p.y += 6;
  p.parrafo(
    "Nota: este es un valor de referencia calculado a partir de la información compartida en la conversación. El precio final, el alcance y las fechas se confirman en la reunión con el equipo. Este documento no es una factura ni una cuenta de cobro.",
    4.6, cursiva, 8.5, TINTA_SUAVE,
  );

  // Pie en todas las páginas
  const pie = `CreaThor · Cotización ${numero} · ${fechaLarga(momento)}`;
  p.paginas.forEach((pagina, i) => {
    p.pagina = pagina;
    p.linea(MARGEN, ANCHO - MARGEN, ALTO - 16, ORO, 0.4);
    p.texto(pie, MARGEN, ALTO - 13.5, normal, 8, TINTA_SUAVE);
    const num = `Página ${i + 1} de ${p.paginas.length}`;
    p.texto(num, ANCHO - MARGEN - normal.widthOfTextAtSize(aWinAnsi(num), 8) / MM, ALTO - 13.5, normal, 8, TINTA_SUAVE);
  });
  return doc.save();
}
