// Conversación libre con LLM: el modelo conversa, las herramientas (y el motor) deciden.
import { Respuesta } from "../respuesta";
import type { MensajeLLM, Sesion } from "../sesion";
import { ErrorLLM, type MensajeAsistente, type ModeloChat } from "./cliente";
import { HERRAMIENTAS } from "./definiciones";
import type { Ejecutor } from "./ejecutor";
import { idiomaDe, instrucciones, saludo } from "./prompt";

const MAX_PASOS_HERRAMIENTAS = 6;
const MAX_HISTORIAL = 40;

/** Separa en burbujas por párrafos, como escribe una persona en el chat. */
export function partir(texto: string): string[] {
  const limpio = texto.replace(/\*\*|__/g, "").replace(/^#+\s*/gm, "").trim();
  return limpio.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, 4);
}

export class Conversador {
  constructor(
    private readonly llm: ModeloChat,
    private readonly ejecutor: Ejecutor,
    private readonly asesora = "Sofía",
  ) {}

  iniciar(s: Sesion): Respuesta {
    const texto = saludo(this.asesora, idiomaDe(s.datos));
    s.historial = [{ role: "assistant", content: texto }];
    return new Respuesta().decir(texto);
  }

  /** Lanza ErrorLLM si el modelo falla; el enrutador cae al modo guiado. */
  async responder(s: Sesion, texto: string): Promise<Respuesta> {
    s.historial.push({ role: "user", content: texto });
    for (let i = 0; i < MAX_PASOS_HERRAMIENTAS; i++) {
      recortar(s.historial);
      const mensaje = await this.llm.completar([{ role: "system", content: instrucciones(this.asesora, new Date(), idiomaDe(s.datos)) }, ...s.historial], HERRAMIENTAS);
      const llamadas = mensaje.tool_calls ?? [];
      s.historial.push(limpiar(mensaje));
      if (!llamadas.length) {
        const burbujas = partir(String(mensaje.content ?? ""));
        if (!burbujas.length) throw new ErrorLLM("el modelo respondió vacío");
        return new Respuesta().decir(...burbujas);
      }
      for (const llamada of llamadas) {
        const resultado = await this.ejecutor.ejecutar(s, String(llamada.function?.name ?? ""), String(llamada.function?.arguments ?? "{}"));
        s.historial.push({ role: "tool", tool_call_id: llamada.id ?? "", content: JSON.stringify(resultado).slice(0, 4000) });
      }
    }
    throw new ErrorLLM("demasiadas llamadas a herramientas seguidas");
  }
}

function limpiar(m: MensajeAsistente): MensajeLLM {
  const limpio: MensajeLLM = { role: "assistant", content: m.content ?? "" };
  if (m.tool_calls?.length) limpio.tool_calls = m.tool_calls;
  return limpio;
}

/** Conserva los últimos mensajes empezando en un turno del cliente (sin resultados huérfanos). */
export function recortar(historial: MensajeLLM[]): void {
  if (historial.length <= MAX_HISTORIAL) return;
  let corte = historial.length - MAX_HISTORIAL;
  while (corte < historial.length && historial[corte]?.role !== "user") corte++;
  historial.splice(0, corte);
}
