// Herramientas del agente: las usan el chat guiado y el LLM. Antes cada una llamaba a un
// microservicio por gRPC o REST; ahora son funciones del mismo Worker sobre D1.
//
// Cada herramienta devuelve un objeto. Si algo falla (p. ej. D1 no responde), devuelve
// {disponible: false, alternativa} para que el agente sepa qué decir (degradación elegante).
import { ANTICIPACION_MINIMA_MS, esHorarioLaboral, espaciosLibres } from "./dominio/agenda";
import { MODALIDAD_POR_DEFECTO, esModalidad, fraseModalidad, type Modalidad } from "./dominio/modalidades";
import { CATALOGO, type Catalogo } from "./dominio/catalogo";
import { RepositorioServicios } from "./datos/servicios";
import { CALCULADORA, type Calculadora, type Estimacion } from "./dominio/cotizador";
import { RepositorioReglas } from "./datos/reglas";
import { CALIFICADOR, CAMPOS_EDITABLES, type Calificador, type Lead, limpiarCambios, nuevoLead, resumenLead } from "./dominio/crm";
import { crearEvento, type Publicador, type TipoEvento } from "./dominio/eventos";
import { etiquetaEspacio, isoBogota } from "./dominio/fechas";
import { avanzar } from "./dominio/etapas";
import { idCorto, tokenSeguro } from "./dominio/texto";
import { RepositorioAgenda } from "./datos/agenda";
import { HorarioOcupado, RepositorioCitas } from "./datos/citas";
import { RepositorioLeads } from "./datos/leads";

export type Resultado = Record<string, unknown> & { disponible?: boolean };

const ALTERNATIVAS = {
  catalogo: "Muestra los servicios generales y ofrece que Yadir envíe el detalle.",
  cotizador: "Explica que el precio lo confirma Yadir y ofrece agendar una reunión.",
  crm: "Continúa la conversación; Yadir revisará los datos personalmente.",
  agenda: "Pide el horario preferido del cliente; Yadir le escribirá hoy para confirmar.",
} as const;

export function noDisponible(servicio: keyof typeof ALTERNATIVAS): Resultado {
  return { disponible: false, servicio, alternativa: ALTERNATIVAS[servicio] };
}

/** Contrato que usan el flujo guiado y el ejecutor del LLM (facilita las pruebas). */
export interface HerramientasAgente {
  buscarServicios(necesidad?: string, presupuestoMax?: number): Promise<Resultado>;
  detalleServicio(servicioId: string): Promise<Resultado>;
  cotizar(servicioId: string, leadId: string, requisitos: Record<string, string>): Promise<Resultado>;
  registrarLead(datos: Record<string, unknown> & { id: string }): Promise<Resultado>;
  actualizarLead(leadId: string, cambios: Record<string, unknown>): Promise<Resultado>;
  verDisponibilidad(dias?: number): Promise<Resultado>;
  agendar(leadId: string, inicio: string, modalidad?: string, preferencia?: string): Promise<Resultado>;
  escalarAHumano(leadId: string, motivo: string): Promise<Resultado>;
}

/** Cotización emitida en este turno: el canal le entrega al cliente el enlace y el PDF. */
export interface CotizacionEmitida {
  id: string;
  enlace: string;
  servicio: string;
  precio_min_cop: number;
  precio_max_cop: number;
  semanas: number;
}

export class Herramientas implements HerramientasAgente {
  private readonly leads: RepositorioLeads;
  private readonly citas: RepositorioCitas;
  private readonly agenda: RepositorioAgenda;
  private readonly servicios: RepositorioServicios;
  private readonly reglas: RepositorioReglas;
  /** Lo que el canal debe entregar al terminar el turno (se llena en cotizar). */
  readonly emitidas: CotizacionEmitida[] = [];

  constructor(
    db: D1Database,
    private readonly publicador: Publicador,
    /** null = el catálogo de D1 (con el YAML como semilla). */
    private catalogoFijo: Catalogo | null = null,
    /** null = las reglas del YAML con los ajustes guardados desde el panel. */
    private calculadoraFija: Calculadora | null = null,
    private readonly calificador: Calificador = CALIFICADOR,
    private readonly reloj: () => Date = () => new Date(),
  ) {
    this.leads = new RepositorioLeads(db);
    this.citas = new RepositorioCitas(db);
    this.agenda = new RepositorioAgenda(db);
    this.servicios = new RepositorioServicios(db);
    this.reglas = new RepositorioReglas(db);
  }

  private async calculadora(): Promise<Calculadora> {
    if (this.calculadoraFija) return this.calculadoraFija;
    try {
      this.calculadoraFija = await this.reglas.calculadora();
    } catch (error) {
      console.error("no se pudieron leer los ajustes de reglas; se usa el YAML", String(error));
      this.calculadoraFija = CALCULADORA;
    }
    return this.calculadoraFija;
  }

  /** Precio orientativo sin guardar nada (cotizador rápido del sitio). */
  async estimar(servicioId: string, requisitos: Record<string, string>): Promise<{ servicio: string; estimacion: Estimacion } | null> {
    const servicio = (await this.catalogo()).obtener(servicioId);
    return servicio ? { servicio: servicio.nombre, estimacion: (await this.calculadora()).estimar(servicio, requisitos) } : null;
  }

  /** Se lee una vez por turno; si D1 falla se usa la semilla para no dejar al cliente sin respuesta. */
  private async catalogo(): Promise<Catalogo> {
    if (this.catalogoFijo) return this.catalogoFijo;
    try {
      this.catalogoFijo = await this.servicios.catalogo();
    } catch (error) {
      console.error("no se pudo leer el catálogo; se usa la semilla", String(error));
      this.catalogoFijo = CATALOGO;
    }
    return this.catalogoFijo;
  }

  async buscarServicios(necesidad = "", presupuestoMax = 0): Promise<Resultado> {
    const catalogo = await this.catalogo();
    let servicios = catalogo.buscar(necesidad, presupuestoMax);
    const coincide = servicios.length > 0;
    if (!coincide && necesidad) servicios = catalogo.buscar("", presupuestoMax);
    return { disponible: true, coincide, servicios };
  }

  async detalleServicio(servicioId: string): Promise<Resultado> {
    const servicio = (await this.catalogo()).obtener(servicioId);
    return servicio ? { disponible: true, servicio } : { disponible: true, error: `No existe el servicio '${servicioId}'` };
  }

  async cotizar(servicioId: string, leadId: string, requisitos: Record<string, string>): Promise<Resultado> {
    const servicio = (await this.catalogo()).obtener(servicioId);
    if (!servicio) return { disponible: true, error: `No existe el servicio '${servicioId}'` };
    const e = (await this.calculadora()).estimar(servicio, requisitos);
    const id = idCorto("C");
    const enlace = tokenSeguro();
    const datosEvento = {
      cotizacion_id: id,
      servicio: servicio.id,
      servicio_nombre: servicio.nombre,
      precio_min_cop: e.precio_min_cop,
      precio_max_cop: e.precio_max_cop,
      semanas: e.semanas,
      reglas_aplicadas: e.reglas_aplicadas,
      requiere_revision_humana: e.requiere_revision_humana,
      enlace,
    };
    let guardada = true;
    try {
      await this.leads.guardarCotizacion({ id, lead_id: leadId, servicio_id: servicio.id, servicio_nombre: servicio.nombre, enlace, ...e });
      await this.aplicarAlLead(leadId, (l) => ({ ...l, ultima_cotizacion: datosEvento, etapa: l.etapa === "nuevo" ? "cotizado" : l.etapa }));
    } catch (error) {
      // El cliente recibe su cotización aunque no se pueda guardar (sin enlace público).
      guardada = false;
      console.error("no se pudo guardar la cotización", String(error));
    }
    await this.publicar("cotizacion.generada", leadId, datosEvento);
    if (guardada) {
      this.emitidas.push({ id, enlace, servicio: servicio.nombre, precio_min_cop: e.precio_min_cop, precio_max_cop: e.precio_max_cop, semanas: e.semanas });
    }
    return {
      disponible: true,
      cotizacion: {
        id,
        servicio: servicio.nombre,
        precio_min_cop: e.precio_min_cop,
        precio_max_cop: e.precio_max_cop,
        semanas_estimadas: e.semanas,
        reglas_aplicadas: e.reglas_aplicadas,
        advertencias: e.advertencias,
        requiere_revision_humana: e.requiere_revision_humana,
        // El canal envía el enlace y el PDF por su cuenta: el agente solo lo menciona.
        enlace_y_pdf_enviados_al_cliente: guardada,
      },
    };
  }

  /** Idempotente por id: repetir el registro actualiza en vez de duplicar. */
  async registrarLead(datos: Record<string, unknown> & { id: string }): Promise<Resultado> {
    if (datos.consentimiento_datos !== true) {
      return { disponible: true, error: "Se requiere autorización de tratamiento de datos (Ley 1581 de 2012)" };
    }
    try {
      const existente = await this.leads.obtener(datos.id);
      if (existente) return { disponible: true, lead: await this.guardar(existente, { ...existente, ...soloConValor(limpiarCambios(datos)) }) };
      const nuevo = this.calificador.calificar(nuevoLead({ ...limpiarCambios(datos), id: datos.id, consentimiento_datos: true }));
      await this.leads.guardar(nuevo);
      await this.avisarSiSeCalifico(null, nuevo);
      return { disponible: true, lead: nuevo };
    } catch (error) {
      console.error("no se pudo registrar el lead", String(error));
      return noDisponible("crm");
    }
  }

  async actualizarLead(leadId: string, cambios: Record<string, unknown>): Promise<Resultado> {
    try {
      const lead = await this.aplicarAlLead(leadId, (l) => ({ ...l, ...limpiarCambios(cambios) }));
      return lead ? { disponible: true, lead } : noDisponible("crm");
    } catch (error) {
      console.error("no se pudo actualizar el lead", String(error));
      return noDisponible("crm");
    }
  }

  async verDisponibilidad(dias = 7): Promise<Resultado> {
    try {
      const ahora = this.reloj();
      const [ocupados, disponibilidad] = await Promise.all([
        this.citas.ocupados(ahora, new Date(ahora.getTime() + (dias + 1) * 86_400_000)),
        this.agenda.disponibilidad(ahora),
      ]);
      const espacios = espaciosLibres(ahora, dias, ocupados, 50, disponibilidad).map((i) => ({ inicio: isoBogota(i), etiqueta: etiquetaEspacio(i) }));
      return { disponible: true, espacios };
    } catch (error) {
      console.error("no se pudo leer la agenda", String(error));
      return noDisponible("agenda");
    }
  }

  async agendar(leadId: string, inicio: string, modalidad: string = MODALIDAD_POR_DEFECTO, preferencia = ""): Promise<Resultado> {
    const fecha = new Date(inicio);
    if (Number.isNaN(fecha.getTime()) || !/(Z|[+-]\d{2}:?\d{2})$/.test(inicio.trim())) {
      return { disponible: true, error: "Fecha inválida: usa el valor «inicio» exacto de ver_disponibilidad" };
    }
    let disponibilidad;
    try {
      disponibilidad = await this.agenda.disponibilidad(this.reloj());
    } catch (error) {
      console.error("no se pudo leer el horario", String(error));
      return noDisponible("agenda");
    }
    if (!esHorarioLaboral(fecha, disponibilidad) || fecha.getTime() < this.reloj().getTime() + ANTICIPACION_MINIMA_MS) {
      return { disponible: true, error: "Horario fuera de la disponibilidad" };
    }
    const m: Modalidad = esModalidad(modalidad) ? modalidad : MODALIDAD_POR_DEFECTO;
    const notas = preferencia.trim().slice(0, 200);
    const cita = { id: idCorto("A"), lead_id: leadId, inicio: fecha, modalidad: m, estado: "agendada" as const, notas };
    try {
      await this.citas.reservar(cita);
    } catch (error) {
      if (error instanceof HorarioOcupado) return { disponible: true, error: "Ese horario acaba de ser tomado" };
      console.error("no se pudo agendar", String(error));
      return noDisponible("agenda");
    }
    await this.publicar("cita.agendada", leadId, { cita_id: cita.id, inicio: isoBogota(fecha), modalidad: m, como: fraseModalidad(m, notas) });
    try {
      await this.aplicarAlLead(leadId, (l) => ({ ...l, etapa: avanzar(l.etapa, "cita_agendada") }));
    } catch (error) {
      console.error("no se pudo actualizar la etapa del lead", String(error));
    }
    return { disponible: true, cita: { id: cita.id, inicio: isoBogota(fecha), etiqueta: etiquetaEspacio(fecha), modalidad: m, como: fraseModalidad(m, notas) } };
  }

  async escalarAHumano(leadId: string, motivo: string): Promise<Resultado> {
    try {
      const lead = await this.aplicarAlLead(leadId, (l) => ({ ...l, pidio_humano: true, etapa: avanzar(l.etapa, "escalado") }), false);
      // Sin lead registrado igual se avisa: el ingeniero ve el motivo y la referencia.
      const resumen = lead ? resumenLead(lead) : { nombre: "Cliente sin registrar", puntaje: 0 };
      await this.publicar("lead.calificado", leadId, { motivo: motivo.slice(0, 300), ...resumen, prioridad: "alta" });
      return { disponible: true, escalado: true };
    } catch (error) {
      console.error("no se pudo escalar", String(error));
      return { ...noDisponible("crm"), escalado: false };
    }
  }

  /** Lee, transforma, recalifica y guarda; avisa si el lead acaba de calificar. */
  private async aplicarAlLead(leadId: string, cambio: (l: Lead) => Lead, avisar = true): Promise<Lead | null> {
    const lead = await this.leads.obtener(leadId);
    if (!lead) return null;
    return this.guardar(lead, cambio(lead), avisar);
  }

  private async guardar(antes: Lead, despues: Lead, avisar = true): Promise<Lead> {
    const calificado = this.calificador.calificar(despues);
    await this.leads.guardar(calificado);
    if (avisar) await this.avisarSiSeCalifico(antes, calificado);
    return calificado;
  }

  /** lead.calificado solo en la transición no calificado → calificado. */
  private async avisarSiSeCalifico(antes: Lead | null, despues: Lead): Promise<void> {
    if (despues.calificado && !antes?.calificado) {
      await this.publicar("lead.calificado", despues.id, { prioridad: despues.prioridad, ...resumenLead(despues) });
    }
  }

  private async publicar(tipo: TipoEvento, leadId: string, datos: Record<string, unknown>): Promise<void> {
    try {
      await this.publicador.publicar(crearEvento(tipo, leadId, datos));
    } catch (error) {
      // Avisar es secundario: la conversación sigue aunque la cola falle.
      console.error("no se pudo publicar el evento", tipo, String(error));
    }
  }
}

/** En una actualización, los campos vacíos no borran lo que ya se sabía. */
function soloConValor<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => (CAMPOS_EDITABLES as readonly string[]).includes(k) && v !== "" && v !== 0 && v !== false)) as Partial<T>;
}
