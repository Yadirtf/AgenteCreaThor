// Exportar la bandeja a CSV (con los mismos filtros que estás viendo). Queda en la auditoría.
import { Auditoria } from "../datos/auditoria";
import { Bandeja } from "../datos/bandeja";
import { aCsv, type Columna } from "../dominio/csv";
import type { Lead } from "../dominio/crm";
import { SEGURIDAD } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { isoBogota } from "../dominio/fechas";
import { privado } from "./acceso";
import { filtroDe } from "./api_clientes";

const precio = (l: Lead, campo: "precio_min_cop" | "precio_max_cop") => Number(l.ultima_cotizacion[campo]) || 0;

const COLUMNAS: Columna<Lead>[] = [
  { titulo: "Id", valor: (l) => l.id },
  { titulo: "Nombre", valor: (l) => l.nombre },
  { titulo: "Teléfono", valor: (l) => l.telefono },
  { titulo: "Canal", valor: (l) => l.canal },
  { titulo: "Etapa", valor: (l) => l.etapa },
  { titulo: "Puntaje", valor: (l) => l.puntaje },
  { titulo: "Prioridad", valor: (l) => l.prioridad },
  { titulo: "Negocio", valor: (l) => l.negocio },
  { titulo: "Necesidad", valor: (l) => l.necesidad },
  { titulo: "Presupuesto (COP)", valor: (l) => l.presupuesto_cop },
  { titulo: "Urgencia", valor: (l) => l.urgencia },
  { titulo: "Decide", valor: (l) => l.es_decisor },
  { titulo: "Servicio cotizado", valor: (l) => String(l.ultima_cotizacion.servicio_nombre ?? l.ultima_cotizacion.servicio ?? "") },
  { titulo: "Cotización mínima (COP)", valor: (l) => precio(l, "precio_min_cop") },
  { titulo: "Cotización máxima (COP)", valor: (l) => precio(l, "precio_max_cop") },
  { titulo: "Creado", valor: (l) => isoBogota(new Date(l.creado_en)) },
  { titulo: "Última actividad", valor: (l) => isoBogota(new Date(l.actualizado_en)) },
];

async function exportar({ env, url }: Contexto): Promise<Response> {
  const filtro = filtroDe(url.searchParams);
  const leads = await new Bandeja(env.DB).exportar(filtro);
  const detalle = [`${leads.length} clientes`, filtro.etapa && `etapa ${filtro.etapa}`, filtro.q && `búsqueda «${filtro.q}»`].filter(Boolean).join(" · ");
  await new Auditoria(env.DB).registrar("exportar_clientes", detalle);
  const hoy = isoBogota(new Date()).slice(0, 10);
  return new Response(aCsv(COLUMNAS, leads), {
    headers: {
      ...SEGURIDAD,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-creathor-${hoy}.csv"`,
    },
  });
}

export function rutasExportar(r: Rutas): Rutas {
  return r.agregar("GET", "/api/admin/exportar/clientes.csv", privado(exportar));
}
