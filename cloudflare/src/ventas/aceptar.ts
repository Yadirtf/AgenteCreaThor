// Cuando el cliente acepta la propuesta (en su página o porque tú lo marcas): el lead pasa a
// «Ganado», nace el proyecto con los hitos de la propuesta y te llega un aviso.
import { canalAvisos } from "../app";
import { Bandeja } from "../datos/bandeja";
import { RepositorioPropuestas } from "../datos/propuestas";
import { RepositorioProyectos } from "../datos/proyectos";
import type { Propuesta } from "../dominio/propuesta";
import type { Proyecto } from "../dominio/proyecto";
import { formatearCop } from "../dominio/texto";
import { valor, type Env } from "../entorno";

export async function aceptarPropuesta(env: Env, ctx: ExecutionContext, p: Propuesta, quien: "cliente" | "ingeniero"): Promise<Proyecto | null> {
  const aceptada = await new RepositorioPropuestas(env.DB).responder(p.id, "aceptada");
  if (!aceptada) return null; // ya respondida o aún en borrador
  const [proyecto] = await Promise.all([
    new RepositorioProyectos(env.DB).desdePropuesta(aceptada),
    new Bandeja(env.DB).cambiarEtapa(aceptada.lead_id, "ganado"),
  ]);
  const panel = `${valor(env.SITIO_URL)}/admin/#/proyectos/${proyecto.id}`;
  const texto = quien === "cliente"
    ? `🎉 ¡Aceptaron la propuesta ${p.id}!\n${p.titulo} · ${formatearCop(p.valor_cop)}\nEl proyecto ya está creado: ${panel}`
    : `✅ Marcaste como aceptada la propuesta ${p.id}. Proyecto creado: ${panel}`;
  ctx.waitUntil(canalAvisos(env).enviar(texto).catch(() => {}));
  return proyecto;
}

export async function rechazarPropuesta(env: Env, ctx: ExecutionContext, p: Propuesta, motivo: string): Promise<boolean> {
  const r = await new RepositorioPropuestas(env.DB).responder(p.id, "rechazada");
  if (!r) return false;
  ctx.waitUntil(canalAvisos(env).enviar(`🙁 La propuesta ${p.id} (${p.titulo}) fue rechazada.${motivo ? `\nMotivo: ${motivo}` : ""}`).catch(() => {}));
  return true;
}
