// API privada del panel: clientes (todas las rutas pasan por `privado`).
import { CANALES } from "../dominio/crm";
import { esEtapa } from "../dominio/etapas";
import { Auditoria } from "../datos/auditoria";
import { Bandeja, type Filtro } from "../datos/bandeja";
import { json, leerJson } from "../http/respuestas";
import type { Contexto, Rutas } from "../http/rutas";
import { privado } from "./acceso";

const ID_VALIDO = /^[A-Za-z0-9_-]{3,64}$/;
const NO_EXISTE = () => json({ detail: "El cliente no existe o fue borrado" }, 404);

/** Filtro de la bandeja a partir de la URL (también lo usa la exportación). */
export function filtroDe(p: URLSearchParams): Filtro {
  const etapa = p.get("etapa");
  const canal = p.get("canal");
  return {
    etapa: esEtapa(etapa) ? etapa : undefined,
    canal: canal && (CANALES as readonly string[]).includes(canal) ? canal : undefined,
    q: p.get("q") ?? undefined,
    pagina: Number(p.get("pagina")) || 0,
  };
}

async function listar({ env, url }: Contexto): Promise<Response> {
  return json(await new Bandeja(env.DB).listar(filtroDe(url.searchParams)));
}

async function ficha({ env, params }: Contexto): Promise<Response> {
  if (!ID_VALIDO.test(params.id ?? "")) return NO_EXISTE();
  const f = await new Bandeja(env.DB).ficha(params.id!);
  return f ? json(f) : NO_EXISTE();
}

async function cambiarEtapa({ env, req, params }: Contexto): Promise<Response> {
  const cuerpo = await leerJson(req);
  if (!esEtapa(cuerpo?.etapa)) return json({ detail: "Etapa inválida" }, 422);
  if (!ID_VALIDO.test(params.id ?? "")) return NO_EXISTE();
  return (await new Bandeja(env.DB).cambiarEtapa(params.id!, cuerpo.etapa)) ? json({ ok: true }) : NO_EXISTE();
}

async function agregarNota({ env, req, params }: Contexto): Promise<Response> {
  const cuerpo = await leerJson(req);
  const texto = typeof cuerpo?.texto === "string" ? cuerpo.texto.trim() : "";
  if (!texto) return json({ detail: "La nota está vacía" }, 422);
  if (!ID_VALIDO.test(params.id ?? "")) return NO_EXISTE();
  const nota = await new Bandeja(env.DB).agregarNota(params.id!, texto);
  return nota ? json(nota, 201) : NO_EXISTE();
}

async function borrarNota({ env, params }: Contexto): Promise<Response> {
  if (!ID_VALIDO.test(params.id ?? "") || !ID_VALIDO.test(params.nota ?? "")) return NO_EXISTE();
  await new Bandeja(env.DB).borrarNota(params.id!, params.nota!);
  return json({ ok: true });
}

async function borrarCliente({ env, params }: Contexto): Promise<Response> {
  if (!ID_VALIDO.test(params.id ?? "")) return NO_EXISTE();
  await new Bandeja(env.DB).borrarTodo(params.id!);
  await new Auditoria(env.DB).registrar("borrar_cliente", params.id!);
  return json({ ok: true });
}

export function rutasClientes(r: Rutas): Rutas {
  return r
    .agregar("GET", "/api/admin/leads", privado(listar))
    .agregar("GET", "/api/admin/leads/:id", privado(ficha))
    .agregar("PATCH", "/api/admin/leads/:id", privado(cambiarEtapa))
    .agregar("DELETE", "/api/admin/leads/:id", privado(borrarCliente))
    .agregar("POST", "/api/admin/leads/:id/notas", privado(agregarNota))
    .agregar("DELETE", "/api/admin/leads/:id/notas/:nota", privado(borrarNota));
}
