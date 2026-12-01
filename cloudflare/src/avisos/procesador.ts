// Procesa un evento: deduplica, avisa (con PDF si es cotización) y gestiona el seguimiento.
// Si algo falla se lanza: la cola reintenta (hasta 3 veces) y el registro evita duplicados.
import type { RegistroIdempotencia } from "../datos/avisos";
import type { Evento } from "../dominio/eventos";
import type { Canal } from "./canal";
import { formatear } from "./formateador";
import { generarPdf } from "./pdf";
import type { Seguidor } from "./seguimiento";

export class Procesador {
  constructor(
    private readonly canal: Canal,
    private readonly registro: RegistroIdempotencia,
    private readonly seguidor: Seguidor | null = null,
  ) {}

  async manejar(e: Evento): Promise<void> {
    if (await this.registro.yaProcesado(e.evento_id)) return;
    const texto = formatear(e);
    if (texto === null) return;
    // Dos marcas: si el PDF falla (p. ej. por el límite de CPU de la capa gratuita), el
    // reintento de la cola no repite el texto que ya llegó.
    const claveTexto = `${e.evento_id}:texto`;
    if (!(await this.registro.yaProcesado(claveTexto))) {
      await this.canal.enviar(texto);
      await this.registro.marcar(claveTexto);
    }
    if (e.tipo === "cotizacion.generada") {
      const nombre = `cotizacion-${String(e.datos.cotizacion_id ?? e.evento_id)}.pdf`;
      await this.canal.enviarDocumento(nombre, await generarPdf(e), `Cotización · ${e.lead_id}`);
    }
    await this.actualizarSeguimiento(e);
    await this.registro.marcar(e.evento_id); // solo tras completar con éxito
  }

  private async actualizarSeguimiento(e: Evento): Promise<void> {
    if (!this.seguidor) return;
    if (e.tipo === "cotizacion.generada") await this.seguidor.programar(e);
    else if (e.tipo === "cita.agendada" || (e.tipo === "lead.calificado" && e.datos.motivo)) {
      await this.seguidor.cancelar(e.lead_id); // agendó o ya lo atiende el ingeniero
    }
  }
}
