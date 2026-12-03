// Elige el modo de conversación: LLM si está configurado, responde y no se pasó el tope
// diario; si no, el guiado. Si el LLM falla a mitad de una conversación, esa sesión sigue en
// modo guiado (el cliente nunca se queda sin respuesta).
import type { Flujo } from "./flujo";
import { ErrorLLM } from "./llm/cliente";
import type { Conversador } from "./llm/conversador";
import { DISCULPA_GUIADO, idiomaDe } from "./llm/prompt";
import { sinAsesoraEnIngles } from "./ingles";
import { Respuesta } from "./respuesta";
import type { Sesion } from "./sesion";

export class Enrutador {
  constructor(
    private readonly flujo: Flujo,
    private readonly conversador: Conversador | null = null,
    /** Devuelve false cuando se acabó el cupo diario de mensajes al LLM. */
    private readonly hayCupoLLM: () => Promise<boolean> = async () => true,
  ) {}

  get modo(): "llm" | "guiado" {
    return this.conversador ? "llm" : "guiado";
  }

  async responder(s: Sesion, entrada: string | null): Promise<Respuesta> {
    const texto = (entrada ?? "").trim().slice(0, 1000);
    // El modo guiado solo existe en español: en inglés, sin IA, se ofrece WhatsApp.
    const ingles = idiomaDe(s.datos) === "en";
    if (ingles && (!this.conversador || s.datos.modo === "guiado")) return sinAsesoraEnIngles();
    if (!this.conversador || s.datos.modo === "guiado") return this.flujo.responder(s, texto);
    if (!texto) return this.conversador.iniciar(s);
    try {
      if (!(await this.hayCupoLLM())) throw new ErrorLLM("se alcanzó el tope diario de mensajes al LLM");
      return await this.conversador.responder(s, texto);
    } catch (error) {
      if (!(error instanceof ErrorLLM)) throw error;
      console.warn("LLM no disponible; la sesión pasa a modo guiado:", error.message.slice(0, 300));
      if (ingles) {
        s.datos.modo = "guiado";
        return sinAsesoraEnIngles();
      }
      const guiado = await this.flujo.responder(s, ""); // reinicia el flujo guiado
      s.datos.modo = "guiado";
      return new Respuesta().decir(DISCULPA_GUIADO, ...guiado.mensajes.slice(1)).ofrecer(...guiado.opciones);
    }
  }
}
