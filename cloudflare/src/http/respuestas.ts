// Respuestas HTTP con las cabeceras de seguridad de siempre.

export const SEGURIDAD: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cache-Control": "no-store",
};

export function json(datos: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...SEGURIDAD, ...extra },
  });
}

/** Páginas generadas por el Worker: sin marcos, sin indexar y con CSP estricta. */
export function html(cuerpo: string, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(cuerpo, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...SEGURIDAD,
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      ...extra,
    },
  });
}

/** Rechaza peticiones que cambian datos desde otro sitio (CSRF) o sin JSON. */
export function mismoOrigen(req: Request): boolean {
  const origen = req.headers.get("Origin");
  return !origen || origen === new URL(req.url).origin;
}

/**
 * Formulario HTML enviado desde una página propia. Con «Referrer-Policy: no-referrer» el
 * navegador manda «Origin: null», así que se usa Sec-Fetch-Site (no lo puede fijar una página).
 */
export function envioPropio(req: Request): boolean {
  const sitio = req.headers.get("Sec-Fetch-Site");
  if (sitio) return sitio === "same-origin";
  return mismoOrigen(req);
}

export async function leerJson(req: Request, maximo = 16_384): Promise<Record<string, unknown> | null> {
  const texto = await req.text();
  if (texto.length > maximo) return null;
  try {
    const datos = JSON.parse(texto || "{}") as unknown;
    return typeof datos === "object" && datos !== null && !Array.isArray(datos) ? (datos as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
