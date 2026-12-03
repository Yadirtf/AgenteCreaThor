// Consultas del panel: bandeja de clientes, ficha completa y borrado (Ley 1581).
import { prefijoSesion, type Linea, type Sesion } from "../chat/sesion";
import type { Lead } from "../dominio/crm";
import { ETAPAS, type Etapa } from "../dominio/etapas";
import { aLead, type FilaLead } from "./leads";

export const POR_PAGINA = 40;

export interface Filtro {
  etapa?: Etapa;
  canal?: string;
  /** Busca en nombre, negocio, necesidad, teléfono e id. */
  q?: string;
  pagina?: number;
}

export interface PaginaBandeja {
  leads: Lead[];
  total: number;
  /** Cuántos leads hay en cada etapa (para los contadores del embudo). */
  conteos: Record<Etapa, number>;
}

export interface CotizacionGuardada {
  id: string;
  servicio_id: string;
  servicio_nombre: string;
  precio_min_cop: number;
  precio_max_cop: number;
  semanas: number;
  reglas_aplicadas: string[];
  requiere_revision: boolean;
  enlace: string | null;
  creada_en: string;
}

export interface CitaGuardada {
  id: string;
  inicio: string;
  modalidad: string;
  notas: string;
  estado: string;
}

export interface Nota {
  id: string;
  texto: string;
  creada_en: string;
}

export interface Ficha {
  lead: Lead;
  cotizaciones: CotizacionGuardada[];
  citas: CitaGuardada[];
  notas: Nota[];
  conversacion: Linea[];
  /** Instante en que tomaste el control del chat (null: responde la asesora). */
  atendida: number | null;
}

/** El lead «W-0123456789» nace de la sesión cuyo id empieza por «0123456789». */

const CAMPOS_BUSQUEDA = ["nombre", "negocio", "necesidad", "telefono", "id"] as const;

/** Escapa los comodines de LIKE para que «%» o «_» del usuario se busquen literalmente. */
const comoTexto = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export class Bandeja {
  constructor(private readonly db: D1Database) {}

  /** WHERE de la búsqueda y el canal (`base`) y el mismo con la etapa (`conEtapa`). */
  private donde(f: Filtro): { base: string; valores: unknown[]; conEtapa: string; valoresEtapa: unknown[] } {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    if (f.canal) {
      condiciones.push("canal = ?");
      valores.push(f.canal);
    }
    const q = f.q?.trim().slice(0, 80);
    if (q) {
      condiciones.push(`(${CAMPOS_BUSQUEDA.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(" OR ")})`);
      valores.push(...CAMPOS_BUSQUEDA.map(() => comoTexto(q)));
    }
    const base = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
    const conEtapa = f.etapa ? `${base ? `${base} AND` : "WHERE"} etapa = ?` : base;
    return { base, valores, conEtapa, valoresEtapa: f.etapa ? [...valores, f.etapa] : valores };
  }

  /** Todos los leads del filtro (sin paginar), para exportar. */
  async exportar(f: Filtro, maximo = 5000): Promise<Lead[]> {
    const { conEtapa, valoresEtapa } = this.donde(f);
    const { results } = await this.db
      .prepare(`SELECT * FROM leads ${conEtapa} ORDER BY creado_en DESC LIMIT ?`)
      .bind(...valoresEtapa, maximo)
      .all<FilaLead>();
    return results.map(aLead);
  }

  async listar(f: Filtro): Promise<PaginaBandeja> {
    const { base, valores, conEtapa, valoresEtapa } = this.donde(f);
    const pagina = Math.max(0, Math.trunc(f.pagina ?? 0));

    const [filas, total, conteos] = await this.db.batch([
      this.db
        .prepare(`SELECT * FROM leads ${conEtapa} ORDER BY actualizado_en DESC, id LIMIT ? OFFSET ?`)
        .bind(...valoresEtapa, POR_PAGINA, pagina * POR_PAGINA),
      this.db.prepare(`SELECT COUNT(*) AS n FROM leads ${conEtapa}`).bind(...valoresEtapa),
      // Los contadores respetan la búsqueda y el canal, pero no la etapa elegida.
      this.db.prepare(`SELECT etapa, COUNT(*) AS n FROM leads ${base} GROUP BY etapa`).bind(...valores),
    ]);
    const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e, 0])) as Record<Etapa, number>;
    for (const r of (conteos?.results ?? []) as { etapa: string; n: number }[]) {
      if (r.etapa in porEtapa) porEtapa[r.etapa as Etapa] = r.n;
    }
    return {
      leads: ((filas?.results ?? []) as FilaLead[]).map(aLead),
      total: ((total?.results ?? [])[0] as { n: number } | undefined)?.n ?? 0,
      conteos: porEtapa,
    };
  }

  async ficha(leadId: string): Promise<Ficha | null> {
    const prefijo = prefijoSesion(leadId);
    const [lead, cotizaciones, citas, notas, sesion] = await this.db.batch([
      this.db.prepare("SELECT * FROM leads WHERE id = ?").bind(leadId),
      this.db.prepare("SELECT * FROM cotizaciones WHERE lead_id = ? ORDER BY creada_en DESC").bind(leadId),
      this.db.prepare("SELECT id, inicio, modalidad, notas, estado FROM citas WHERE lead_id = ? ORDER BY inicio DESC").bind(leadId),
      this.db.prepare("SELECT id, texto, creada_en FROM notas WHERE lead_id = ? ORDER BY creada_en DESC").bind(leadId),
      this.db.prepare("SELECT datos FROM sesiones WHERE id >= ? AND id < ? ORDER BY actualizada DESC LIMIT 1").bind(prefijo, `${prefijo}~`),
    ]);
    const fila = (lead?.results ?? [])[0] as FilaLead | undefined;
    if (!fila) return null;
    const datosSesion = ((sesion?.results ?? [])[0] as { datos: string } | undefined)?.datos;
    const s = datosSesion ? (JSON.parse(datosSesion) as Sesion) : null;
    return {
      lead: aLead(fila),
      cotizaciones: ((cotizaciones?.results ?? []) as Record<string, unknown>[]).map(aCotizacion),
      citas: (citas?.results ?? []) as unknown as CitaGuardada[],
      notas: (notas?.results ?? []) as unknown as Nota[],
      conversacion: s?.transcripcion ?? [],
      atendida: s?.atendida ?? null,
    };
  }

  /** Cambia la etapa a mano. Devuelve false si el lead no existe. */
  async cambiarEtapa(leadId: string, etapa: Etapa, ahora = new Date()): Promise<boolean> {
    const r = await this.db.prepare("UPDATE leads SET etapa = ?, actualizado_en = ? WHERE id = ?").bind(etapa, ahora.toISOString(), leadId).run();
    return (r.meta?.changes ?? 0) > 0;
  }

  async agregarNota(leadId: string, texto: string, ahora = new Date()): Promise<Nota | null> {
    const existe = await this.db.prepare("SELECT 1 FROM leads WHERE id = ?").bind(leadId).first();
    if (!existe) return null;
    const nota = { id: crypto.randomUUID(), texto: texto.trim().slice(0, 2000), creada_en: ahora.toISOString() };
    await this.db.batch([
      this.db.prepare("INSERT INTO notas (id, lead_id, texto, creada_en) VALUES (?, ?, ?, ?)").bind(nota.id, leadId, nota.texto, nota.creada_en),
      this.db.prepare("UPDATE leads SET actualizado_en = ? WHERE id = ?").bind(nota.creada_en, leadId),
    ]);
    return nota;
  }

  async borrarNota(leadId: string, notaId: string): Promise<void> {
    await this.db.prepare("DELETE FROM notas WHERE id = ? AND lead_id = ?").bind(notaId, leadId).run();
  }

  /** Derecho de supresión (Ley 1581): borra todo lo que se sabe del cliente, en una transacción. */
  async borrarTodo(leadId: string): Promise<void> {
    const prefijo = prefijoSesion(leadId);
    await this.db.batch([
      this.db.prepare("DELETE FROM leads WHERE id = ?").bind(leadId),
      this.db.prepare("DELETE FROM cotizaciones WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM citas WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM notas WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM seguimientos WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM propuestas WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM proyectos WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM solicitudes WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM resenas WHERE lead_id = ?").bind(leadId),
      this.db.prepare("DELETE FROM sesiones WHERE id >= ? AND id < ?").bind(prefijo, `${prefijo}~`),
    ]);
  }
}

export function aCotizacion(f: Record<string, unknown>): CotizacionGuardada {
  return {
    id: String(f.id),
    servicio_id: String(f.servicio_id),
    servicio_nombre: String(f.servicio_nombre || f.servicio_id),
    precio_min_cop: Number(f.precio_min_cop),
    precio_max_cop: Number(f.precio_max_cop),
    semanas: Number(f.semanas),
    reglas_aplicadas: JSON.parse(String(f.reglas_aplicadas || "[]")) as string[],
    requiere_revision: f.requiere_revision === 1,
    enlace: typeof f.enlace === "string" ? f.enlace : null,
    creada_en: String(f.creada_en),
  };
}
