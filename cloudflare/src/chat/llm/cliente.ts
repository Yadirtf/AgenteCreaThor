// Cliente de chat con herramientas para APIs compatibles con OpenAI (OpenRouter por defecto).
import type { MensajeLLM } from "../sesion";

/** El modelo no respondió o respondió algo inutilizable: se pasa al modo guiado. */
export class ErrorLLM extends Error {}

export interface MensajeAsistente {
  content?: string | null;
  tool_calls?: { id?: string; function?: { name?: string; arguments?: string } }[];
}

export interface ModeloChat {
  completar(mensajes: MensajeLLM[], herramientas: unknown[]): Promise<MensajeAsistente>;
}

export class ClienteLLM implements ModeloChat {
  constructor(
    private readonly apiKey: string,
    private readonly modelo: string,
    private readonly urlBase = "https://openrouter.ai/api/v1",
    private readonly timeoutMs = 20_000,
  ) {}

  async completar(mensajes: MensajeLLM[], herramientas: unknown[]): Promise<MensajeAsistente> {
    let r: Response;
    try {
      r = await fetch(`${this.urlBase.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "X-Title": "CreaThor - asistente comercial",
        },
        body: JSON.stringify({ model: this.modelo, messages: mensajes, tools: herramientas, temperature: 0.6, max_tokens: 600 }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ErrorLLM(`sin conexión con el LLM: ${String(error)}`);
    }
    const cuerpo = await r.text();
    if (!r.ok) throw new ErrorLLM(`LLM respondió ${r.status}: ${cuerpo.slice(0, 300)}`);
    try {
      const mensaje = (JSON.parse(cuerpo) as { choices: { message: MensajeAsistente }[] }).choices[0]?.message;
      if (!mensaje) throw new Error("sin choices");
      return mensaje;
    } catch {
      throw new ErrorLLM(`respuesta inesperada del LLM: ${cuerpo.slice(0, 300)}`);
    }
  }
}
