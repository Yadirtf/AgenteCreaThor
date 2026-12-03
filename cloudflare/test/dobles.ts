// Herramientas falsas para probar las conversaciones sin D1.
import type { HerramientasAgente, Resultado } from "../src/herramientas";

export class HerramientasFalsas implements HerramientasAgente {
  llamadas: [string, unknown[]][] = [];
  agendaCaida = false;

  private anotar(nombre: string, args: unknown[]) {
    this.llamadas.push([nombre, args]);
  }

  async buscarServicios(necesidad = ""): Promise<Resultado> {
    this.anotar("buscar", [necesidad]);
    const hotel = { id: "hotelos", nombre: "HotelOS", precio_base_cop: 3_500_000 };
    const coincide = !necesidad || necesidad.includes("hotel");
    return { disponible: true, coincide, servicios: [hotel] };
  }
  async detalleServicio(id: string): Promise<Resultado> {
    return { disponible: true, servicio: { id, nombre: "HotelOS", descripcion: "Gestión hotelera.", precio_base_cop: 3_500_000, semanas_estimadas: 6 } };
  }
  async cotizar(servicioId: string, leadId: string, requisitos: Record<string, string>): Promise<Resultado> {
    this.anotar("cotizar", [servicioId, leadId, requisitos]);
    return { disponible: true, cotizacion: { servicio: "HotelOS", precio_min_cop: 4_200_000, precio_max_cop: 5_040_000, semanas_estimadas: 7, reglas_aplicadas: ["P01: +20 % por integración con pasarela de pagos"] } };
  }
  async registrarLead(datos: Record<string, unknown>): Promise<Resultado> {
    this.anotar("registrar", [datos]);
    return { disponible: true, lead: datos };
  }
  async actualizarLead(id: string, cambios: Record<string, unknown>): Promise<Resultado> {
    this.anotar("actualizar", [id, cambios]);
    return { disponible: true, lead: cambios };
  }
  async verDisponibilidad(): Promise<Resultado> {
    if (this.agendaCaida) return { disponible: false };
    return { disponible: true, espacios: [{ inicio: "2026-12-02T08:00:00-05:00", etiqueta: "miércoles 2/12 · 8:00 a. m." }] };
  }
  async agendar(leadId: string, inicio: string, modalidad = "videollamada", preferencia = ""): Promise<Resultado> {
    this.anotar("agendar", [leadId, inicio, modalidad, preferencia]);
    return { disponible: true, cita: { id: "A-1", inicio } };
  }
  async escalarAHumano(leadId: string, motivo: string): Promise<Resultado> {
    this.anotar("escalar", [leadId, motivo]);
    return { disponible: true, escalado: true };
  }
}
