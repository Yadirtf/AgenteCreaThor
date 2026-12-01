// Canal de avisos al ingeniero: Telegram si hay token y chat; si no, los logs del Worker.

export interface Canal {
  nombre: string;
  enviar(texto: string): Promise<void>;
  enviarDocumento(nombre: string, contenido: Uint8Array, leyenda: string): Promise<void>;
}

/** Telegram rechazó la petición; el mensaje trae la causa en lenguaje claro. */
export class ErrorTelegram extends Error {}

const PISTAS: Record<number, string> = {
  401: "el TELEGRAM_TOKEN es inválido (cópialo de nuevo desde @BotFather)",
  404: "el TELEGRAM_TOKEN es inválido (cópialo de nuevo desde @BotFather)",
  400: "el TELEGRAM_CHAT_ID no es correcto, o aún no le escribiste /start a tu bot",
  403: "el bot fue bloqueado o no tiene permiso en ese chat",
};

export class Telegram {
  constructor(private readonly token: string) {}

  async llamar(metodo: string, cuerpo: Record<string, unknown> | FormData): Promise<unknown> {
    const esForm = cuerpo instanceof FormData;
    let r: Response;
    try {
      r = await fetch(`https://api.telegram.org/bot${this.token}/${metodo}`, {
        method: "POST",
        headers: esForm ? undefined : { "Content-Type": "application/json" },
        body: esForm ? cuerpo : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      throw new ErrorTelegram(`sin conexión con api.telegram.org: ${String(error)}`);
    }
    const datos = (await r.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: unknown };
    if (!r.ok || !datos.ok) {
      throw new ErrorTelegram(`Telegram ${r.status}: ${datos.description ?? ""} → ${PISTAS[r.status] ?? "error de Telegram"}`);
    }
    return datos.result;
  }

  enviarMensaje(chatId: string | number, texto: string, extra: Record<string, unknown> = {}): Promise<unknown> {
    return this.llamar("sendMessage", { chat_id: chatId, text: texto.slice(0, 4096), ...extra });
  }
}

export class CanalTelegram implements Canal {
  nombre = "telegram";

  constructor(
    private readonly bot: Telegram,
    private readonly chatId: string,
  ) {}

  async enviar(texto: string): Promise<void> {
    await this.bot.enviarMensaje(this.chatId, texto);
  }

  async enviarDocumento(nombre: string, contenido: Uint8Array, leyenda: string): Promise<void> {
    const form = new FormData();
    form.append("chat_id", this.chatId);
    form.append("caption", leyenda.slice(0, 1000));
    form.append("document", new Blob([contenido], { type: "application/pdf" }), nombre.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 80));
    await this.bot.llamar("sendDocument", form);
  }
}

/** Sin Telegram: el aviso queda en los logs (`npx wrangler tail`). */
export class CanalLogs implements Canal {
  nombre = "logs";

  async enviar(texto: string): Promise<void> {
    console.log(`AVISO AL INGENIERO\n${texto}`);
  }

  async enviarDocumento(nombre: string, contenido: Uint8Array): Promise<void> {
    console.log(`documento generado: ${nombre} (${contenido.byteLength} bytes)`);
  }
}
