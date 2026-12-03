// Seguimiento: recuerda al ingeniero los leads que cotizaron y no agendaron.
// Máximo 2 recordatorios (a las 48 h y a las 96 h). Agendar o escalar lo cancela.
import type { AgendaSeguimientos } from "../datos/avisos";
import type { Evento } from "../dominio/eventos";
import type { Boton, Canal } from "./canal";

export const MAX_RECORDATORIOS = 2;

export class Seguidor {
  constructor(
    private readonly agenda: AgendaSeguimientos,
    private readonly canal: Canal,
    private readonly esperaMs = 48 * 3600 * 1000,
    private readonly reloj: () => number = Date.now,
    /** Botones para escribirle al cliente desde el aviso (opcional). */
    private readonly botones?: (leadId: string) => Promise<Boton[][]>,
  ) {}

  programar(e: Evento): Promise<void> {
    const datos = { servicio: e.datos.servicio_nombre ?? e.datos.servicio ?? "", cotizacion_id: e.datos.cotizacion_id ?? "" };
    return this.agenda.programar(e.lead_id, this.reloj() + this.esperaMs, datos, 1);
  }

  cancelar(leadId: string): Promise<void> {
    return this.agenda.cancelar(leadId);
  }

  /** Envía los recordatorios vencidos (lo llama el cron cada hora). Devuelve cuántos envió. */
  async revisar(): Promise<number> {
    let enviados = 0;
    for (const { lead_id, datos, intento } of await this.agenda.reclamarVencidos(this.reloj())) {
      try {
        const botones = (await this.botones?.(lead_id).catch(() => [])) ?? [];
        await this.canal.enviar(mensaje(lead_id, datos, intento, this.esperaMs, botones.length > 1), botones);
      } catch (error) {
        console.error("no se pudo enviar el seguimiento; se reintenta en la próxima hora", String(error));
        await this.agenda.programar(lead_id, this.reloj(), datos, intento);
        continue;
      }
      enviados++;
      if (intento < MAX_RECORDATORIOS) await this.agenda.programar(lead_id, this.reloj() + this.esperaMs, datos, intento + 1);
    }
    return enviados;
  }
}

function mensaje(leadId: string, datos: Record<string, unknown>, intento: number, esperaMs: number, conBotones = false): string {
  const horas = (esperaMs * intento) / 3_600_000;
  const hace = horas >= 1 ? `${Math.round(horas)} h` : `${Math.round(horas * 60)} min`;
  return (
    `⏰ Seguimiento ${intento}/${MAX_RECORDATORIOS} · ${leadId}\n` +
    `Cotizó ${String(datos.servicio ?? "")} (${String(datos.cotizacion_id ?? "")}) hace ~${hace} y no ha agendado. ${conBotones ? "¿Le escribo de tu parte? Le mando un saludo corto con el enlace para agendar y su cotización." : "Escríbele para retomar."}`
  );
}
