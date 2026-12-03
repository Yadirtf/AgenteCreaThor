// Sesión del administrador: cookie firmada con HMAC-SHA256, sin estado en el servidor.
// La llave se deriva de ADMIN_CLAVE: cambiar la clave cierra todas las sesiones abiertas.
import { iguales } from "../canales/telegram";

export const COOKIE = "__Host-creathor_admin";
export const DURACION_MS = 14 * 86_400_000;
export const LARGO_MINIMO_CLAVE = 12;

const texto = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Decodifica solo la forma canónica: otra escritura de los mismos bytes (bits de relleno) se rechaza. */
function desdeB64url(valor: string): Uint8Array | null {
  try {
    const bin = atob(valor.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return b64url(bytes) === valor ? bytes : null;
  } catch {
    return null;
  }
}

async function llave(clave: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", texto.encode(`creathor-admin-sesion:${clave}`));
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** Token «vence.nonce.firma». */
export async function firmar(clave: string, ahora = Date.now()): Promise<string> {
  const cuerpo = `${ahora + DURACION_MS}.${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", await llave(clave), texto.encode(cuerpo)));
  return `${cuerpo}.${b64url(firma)}`;
}

export async function verificar(clave: string, token: string, ahora = Date.now()): Promise<boolean> {
  const partes = token.split(".");
  if (partes.length !== 3) return false;
  const [vence, nonce, firma] = partes as [string, string, string];
  if (!/^\d{13}$/.test(vence) || Number(vence) <= ahora) return false;
  const bytes = desdeB64url(firma);
  if (!bytes) return false;
  return crypto.subtle.verify("HMAC", await llave(clave), bytes, texto.encode(`${vence}.${nonce}`));
}

/** Compara la clave en tiempo constante (sobre sus huellas, del mismo largo). */
export async function claveCorrecta(intento: string, clave: string): Promise<boolean> {
  const huella = async (v: string) => b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", texto.encode(v))));
  return iguales(await huella(intento), await huella(clave));
}

export function leerCookie(req: Request, nombre = COOKIE): string {
  for (const parte of (req.headers.get("Cookie") ?? "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nombre) return v.join("=");
  }
  return "";
}

export function cookie(token: string, maxAgeS = DURACION_MS / 1000): string {
  return `${COOKIE}=${token}; Path=/; Max-Age=${maxAgeS}; HttpOnly; Secure; SameSite=Strict`;
}
