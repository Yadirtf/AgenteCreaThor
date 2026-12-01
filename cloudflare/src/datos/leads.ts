// Repositorio de leads y cotizaciones en D1. SQL siempre parametrizado.
import type { Lead } from "../dominio/crm";

interface FilaLead {
  id: string;
  nombre: string;
  canal: string;
  telefono: string;
  negocio: string;
  necesidad: string;
  presupuesto_cop: number;
  urgencia: string;
  es_decisor: number;
  consentimiento: number;
  etapa: string;
  puntaje: number;
  calificado: number;
  prioridad: string;
  explicacion: string;
  ultima_cotizacion: string;
  pidio_humano: number;
  creado_en: string;
}

function aLead(f: FilaLead): Lead {
  return {
    id: f.id,
    nombre: f.nombre,
    canal: f.canal as Lead["canal"],
    telefono: f.telefono,
    negocio: f.negocio,
    necesidad: f.necesidad,
    presupuesto_cop: f.presupuesto_cop,
    urgencia: f.urgencia === "alta" ? "alta" : "normal",
    es_decisor: f.es_decisor === 1,
    consentimiento_datos: f.consentimiento === 1,
    etapa: f.etapa as Lead["etapa"],
    puntaje: f.puntaje,
    calificado: f.calificado === 1,
    prioridad: f.prioridad,
    explicacion: JSON.parse(f.explicacion) as string[],
    ultima_cotizacion: JSON.parse(f.ultima_cotizacion) as Record<string, unknown>,
    pidio_humano: f.pidio_humano === 1,
    creado_en: f.creado_en,
  };
}

export class RepositorioLeads {
  constructor(private readonly db: D1Database) {}

  async obtener(id: string): Promise<Lead | null> {
    const f = await this.db.prepare("SELECT * FROM leads WHERE id = ?").bind(id).first<FilaLead>();
    return f ? aLead(f) : null;
  }

  async recientes(limite = 5): Promise<Lead[]> {
    const { results } = await this.db.prepare("SELECT * FROM leads ORDER BY creado_en DESC LIMIT ?").bind(limite).all<FilaLead>();
    return results.map(aLead);
  }

  async guardar(l: Lead): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO leads (id, nombre, canal, telefono, negocio, necesidad, presupuesto_cop, urgencia,
           es_decisor, consentimiento, etapa, puntaje, calificado, prioridad, explicacion,
           ultima_cotizacion, pidio_humano, creado_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           nombre = excluded.nombre, canal = excluded.canal, telefono = excluded.telefono,
           negocio = excluded.negocio, necesidad = excluded.necesidad,
           presupuesto_cop = excluded.presupuesto_cop, urgencia = excluded.urgencia,
           es_decisor = excluded.es_decisor, etapa = excluded.etapa, puntaje = excluded.puntaje,
           calificado = excluded.calificado, prioridad = excluded.prioridad,
           explicacion = excluded.explicacion, ultima_cotizacion = excluded.ultima_cotizacion,
           pidio_humano = excluded.pidio_humano`,
      )
      .bind(
        l.id, l.nombre, l.canal, l.telefono, l.negocio, l.necesidad, l.presupuesto_cop, l.urgencia,
        l.es_decisor ? 1 : 0, l.consentimiento_datos ? 1 : 0, l.etapa, l.puntaje, l.calificado ? 1 : 0,
        l.prioridad, JSON.stringify(l.explicacion), JSON.stringify(l.ultima_cotizacion),
        l.pidio_humano ? 1 : 0, l.creado_en,
      )
      .run();
  }

  async guardarCotizacion(c: {
    id: string;
    lead_id: string;
    servicio_id: string;
    precio_min_cop: number;
    precio_max_cop: number;
    semanas: number;
    reglas_aplicadas: string[];
  }): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO cotizaciones (id, lead_id, servicio_id, precio_min_cop, precio_max_cop, semanas, reglas_aplicadas, creada_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(c.id, c.lead_id, c.servicio_id, c.precio_min_cop, c.precio_max_cop, c.semanas, JSON.stringify(c.reglas_aplicadas), new Date().toISOString())
      .run();
  }
}
