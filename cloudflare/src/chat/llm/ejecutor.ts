// Ejecuta las herramientas que pide el LLM, atadas a la sesión del cliente.
// Aquí viven las salvaguardas que no dependen del modelo: consentimiento antes de guardar
// datos, cliente registrado antes de cotizar o agendar, y lista blanca de requisitos.
import { REQUISITOS_SOPORTADOS } from "../../dominio/cotizador";
import { MODALIDAD_POR_DEFECTO } from "../../dominio/modalidades";
import type { HerramientasAgente, Resultado } from "../../herramientas";
import { leadId, type Sesion } from "../sesion";

const CAMPOS_LEAD = ["telefono", "negocio", "necesidad", "presupuesto_cop", "urgencia", "es_decisor"];
const SIN_REGISTRO = { error: "Primero pide el consentimiento de datos y registra al cliente con registrar_cliente." };

type Args = Record<string, unknown>;
const aTexto = (v: unknown) => (typeof v === "boolean" ? (v ? "si" : "no") : String(v));

export class Ejecutor {
  constructor(private readonly h: HerramientasAgente) {}

  async ejecutar(s: Sesion, nombre: string, argumentos: string): Promise<Resultado> {
    let a: Args;
    try {
      const crudo = JSON.parse(argumentos || "{}") as unknown;
      if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) throw new Error();
      a = crudo as Args;
    } catch {
      return { error: "Argumentos inválidos: envía un objeto JSON." };
    }
    try {
      switch (nombre) {
        case "buscar_servicios":
          return await this.h.buscarServicios(String(a.necesidad ?? "").slice(0, 100));
        case "detalle_servicio":
          return await this.h.detalleServicio(String(a.servicio_id ?? ""));
        case "registrar_cliente":
          return await this.registrar(s, a);
        case "cotizar": {
          if (!s.datos.registrado) return SIN_REGISTRO;
          const requisitos = Object.fromEntries(REQUISITOS_SOPORTADOS.filter((k) => a[k] != null).map((k) => [k, aTexto(a[k])]));
          return await this.h.cotizar(String(a.servicio_id ?? ""), leadId(s), requisitos);
        }
        case "ver_disponibilidad": {
          const dias = Math.min(Math.max(Math.trunc(Number(a.dias) || 7), 1), 14);
          const res = await this.h.verDisponibilidad(dias);
          if (Array.isArray(res.espacios)) res.espacios = res.espacios.slice(0, 8);
          return res;
        }
        case "agendar":
          if (!s.datos.registrado) return SIN_REGISTRO;
          return await this.h.agendar(leadId(s), String(a.inicio ?? ""), String(a.modalidad || MODALIDAD_POR_DEFECTO), String(a.preferencia ?? ""));
        case "escalar_a_humano":
          if (!s.datos.registrado) return SIN_REGISTRO;
          return await this.h.escalarAHumano(leadId(s), String(a.motivo ?? "").slice(0, 300));
        default:
          return { error: `Herramienta desconocida: ${nombre}` };
      }
    } catch (error) {
      console.error("fallo ejecutando herramienta", nombre, String(error));
      return { error: "No se pudo completar; ofrece otra opción o escalar a Yadir." };
    }
  }

  private async registrar(s: Sesion, a: Args): Promise<Resultado> {
    if (a.consentimiento_datos !== true && !s.datos.consentimiento) {
      return { error: "El cliente no ha aceptado el tratamiento de datos; pídeselo antes." };
    }
    s.datos.consentimiento = true;
    const datos: Args = Object.fromEntries(CAMPOS_LEAD.filter((k) => a[k] != null && a[k] !== "").map((k) => [k, a[k]]));
    if (s.datos.telefono && !datos.telefono) datos.telefono = s.datos.telefono; // WhatsApp ya trae el número
    if (s.datos.registrado) {
      if (a.nombre) datos.nombre = String(a.nombre).slice(0, 120);
      return Object.keys(datos).length ? this.h.actualizarLead(leadId(s), datos) : { ok: true };
    }
    const res = await this.h.registrarLead({
      ...datos,
      id: leadId(s),
      nombre: String(a.nombre || "Cliente web").slice(0, 120),
      canal: s.datos.canal ?? "web",
      consentimiento_datos: true,
    });
    if (res.lead) s.datos.registrado = true;
    return res;
  }
}
