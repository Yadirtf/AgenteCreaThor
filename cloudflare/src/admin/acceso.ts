// Entrada y salida del panel, y el guardián de las rutas privadas.
import { Contadores } from "../datos/avisos";
import { valor, type Env } from "../entorno";
import { json, leerJson, mismoOrigen } from "../http/respuestas";
import type { Contexto, Manejador } from "../http/rutas";
import { LARGO_MINIMO_CLAVE, claveCorrecta, cookie, firmar, leerCookie, verificar } from "./sesion";

const INTENTOS_POR_IP = 8; // cada 15 minutos
const INTENTOS_TOTALES = 40; // cada hora, sumando todas las IP

/** null si la clave no está configurada o es demasiado corta. */
function claveAdmin(env: Env): string | null {
  const clave = valor(env.ADMIN_CLAVE);
  return clave.length >= LARGO_MINIMO_CLAVE ? clave : null;
}

const SIN_CONFIGURAR = () =>
  json({ detail: `El panel está apagado: falta el secreto ADMIN_CLAVE (mínimo ${LARGO_MINIMO_CLAVE} caracteres).`, configurado: false }, 503);

async function hayIntentos(env: Env, ip: string): Promise<boolean> {
  const ahora = Date.now();
  const c = new Contadores(env.DB);
  const ventana = Math.floor(ahora / 900_000);
  const hora = Math.floor(ahora / 3_600_000);
  const [porIp, total] = await Promise.all([
    c.incrementar(`login:${ip}:${ventana}`, (ventana + 2) * 900_000),
    c.incrementar(`login:*:${hora}`, (hora + 2) * 3_600_000),
  ]);
  return porIp <= INTENTOS_POR_IP && total <= INTENTOS_TOTALES;
}

export async function entrar({ req, env }: Contexto): Promise<Response> {
  const clave = claveAdmin(env);
  if (!clave) return SIN_CONFIGURAR();
  if (!mismoOrigen(req)) return json({ detail: "Origen no permitido" }, 403);
  if (!(await hayIntentos(env, req.headers.get("CF-Connecting-IP") ?? "local"))) {
    return json({ detail: "Demasiados intentos. Espera unos minutos." }, 429);
  }
  const cuerpo = await leerJson(req, 1024);
  const intento = typeof cuerpo?.clave === "string" ? cuerpo.clave : "";
  if (!(await claveCorrecta(intento, clave))) return json({ detail: "Clave incorrecta" }, 401);
  return json({ ok: true }, 200, { "Set-Cookie": cookie(await firmar(clave)) });
}

export function salir(): Response {
  return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
}

export async function estado({ req, env }: Contexto): Promise<Response> {
  const clave = claveAdmin(env);
  if (!clave) return SIN_CONFIGURAR();
  return json({ configurado: true, autenticado: await verificar(clave, leerCookie(req)) });
}

/**
 * Envuelve una ruta privada: exige sesión válida y, si cambia datos, el mismo origen y la
 * cabecera X-CreaThor (un formulario de otro sitio no puede enviarla: defensa CSRF doble).
 */
export function privado(manejar: Manejador): Manejador {
  return async (c) => {
    const clave = claveAdmin(c.env);
    if (!clave) return SIN_CONFIGURAR();
    if (!(await verificar(clave, leerCookie(c.req)))) return json({ detail: "Inicia sesión" }, 401);
    if (c.req.method !== "GET" && (!mismoOrigen(c.req) || c.req.headers.get("X-CreaThor") !== "1")) {
      return json({ detail: "Petición no permitida" }, 403);
    }
    return manejar(c);
  };
}
