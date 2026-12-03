// Comandos del ingeniero en Telegram: un panel de bolsillo sin abrir la web.
import { fraseModalidad } from "../dominio/modalidades";
import { leerResumen, textoResumen } from "../avisos/resumen";
import { Bandeja } from "../datos/bandeja";
import { RepositorioCitas } from "../datos/citas";
import { RepositorioLeads } from "../datos/leads";
import { etiquetaEspacio } from "../dominio/fechas";
import { textoFicha } from "./ficha_texto";

export const AYUDA = [
  "🧭 Tu panel de bolsillo:",
  "/hoy · cómo va el día",
  "/leads · últimos clientes",
  "/citas · próximas reuniones",
  "/lead Ana · ficha de un cliente (por nombre, teléfono o id)",
  "/nota W-123 texto · guardar una nota en su ficha",
].join("\n");

type Comando = (db: D1Database, argumento: string, sitio: string, ahora: Date) => Promise<string>;

const COMANDOS: Record<string, Comando> = {
  async hoy(db, _a, sitio, ahora) {
    return textoResumen(await leerResumen(db, ahora, `${sitio}/admin/`), ahora);
  },

  async leads(db) {
    const leads = await new RepositorioLeads(db).recientes(8);
    if (!leads.length) return "Aún no hay clientes registrados.";
    return leads.map((l) => `${l.calificado ? "✅" : "•"} ${l.nombre} · ${l.etapa} · ${l.puntaje}/100\n   /lead ${l.id}`).join("\n");
  },

  async citas(db, _a, _s, ahora) {
    const citas = await new RepositorioCitas(db).entre(ahora, new Date(ahora.getTime() + 14 * 86_400_000));
    const activas = citas.filter((c) => c.estado === "agendada").slice(0, 10);
    if (!activas.length) return "No tienes reuniones en las próximas dos semanas.";
    return activas.map((c) => `📅 ${etiquetaEspacio(c.inicio)} · ${c.nombre} · ${fraseModalidad(c.modalidad, c.notas)}\n   /lead ${c.lead_id}`).join("\n");
  },

  async lead(db, argumento, sitio, ahora) {
    if (!argumento) return "Dime a quién: /lead Ana, /lead 3184750620 o /lead W-0123456789";
    const bandeja = new Bandeja(db);
    const directa = await bandeja.ficha(argumento);
    if (directa) return textoFicha(directa, sitio, ahora);
    const { leads } = await bandeja.listar({ q: argumento });
    if (!leads.length) return `No encontré a «${argumento}».`;
    if (leads.length > 1) return [`Encontré ${leads.length}. ¿Cuál?`, ...leads.slice(0, 6).map((l) => `• ${l.nombre} · ${l.etapa}  /lead ${l.id}`)].join("\n");
    const ficha = await bandeja.ficha(leads[0]!.id);
    return ficha ? textoFicha(ficha, sitio, ahora) : `No encontré a «${argumento}».`;
  },

  async nota(db, argumento, _s, ahora) {
    const [id = "", ...resto] = argumento.split(/\s+/);
    const texto = resto.join(" ").trim();
    if (!id || !texto) return "Así: /nota W-0123456789 Quiere arrancar en enero";
    const nota = await new Bandeja(db).agregarNota(id, texto, ahora);
    return nota ? "📝 Nota guardada en su ficha." : `No existe el cliente ${id}.`;
  },
};

/** «/lead@CreaThorBot Ana» → ["lead", "Ana"]. */
export function separar(texto: string): [string, string] {
  const m = /^\/([a-z]+)(?:@\w+)?\s*([\s\S]*)$/i.exec(texto.trim());
  return m ? [m[1]!.toLowerCase(), m[2]!.trim().slice(0, 500)] : ["", ""];
}

export async function comandoIngeniero(db: D1Database, texto: string, sitio: string, ahora = new Date()): Promise<string> {
  const [nombre, argumento] = separar(texto);
  const comando = COMANDOS[nombre];
  return comando ? comando(db, argumento, sitio, ahora) : `✅ Este chat recibe los avisos de CreaThor.\n\n${AYUDA}`;
}
