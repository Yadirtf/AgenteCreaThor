// Cliente de la API privada. Toda petición que cambia datos lleva X-CreaThor (defensa CSRF).

export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}

async function pedir(metodo, ruta, cuerpo) {
  let r;
  try {
    r = await fetch(ruta, {
      method: metodo,
      credentials: "same-origin",
      headers: { ...(cuerpo ? { "Content-Type": "application/json" } : {}), ...(metodo !== "GET" ? { "X-CreaThor": "1" } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch (_) {
    throw new ErrorApi("Sin conexión. Revisa tu internet.", 0);
  }
  const datos = await r.json().catch(() => ({}));
  if (r.status === 401 && ruta !== "/api/admin/entrar") window.dispatchEvent(new Event("sesion-vencida"));
  if (!r.ok) throw new ErrorApi(datos.detail || "Algo salió mal. Intenta de nuevo.", r.status);
  return datos;
}

const lead = (id) => `/api/admin/leads/${encodeURIComponent(id)}`;

export const api = {
  estado: () => pedir("GET", "/api/admin/estado"),
  entrar: (clave) => pedir("POST", "/api/admin/entrar", { clave }),
  salir: () => pedir("POST", "/api/admin/salir"),
  leads: (filtro) => pedir("GET", `/api/admin/leads?${new URLSearchParams(Object.entries(filtro).filter(([, v]) => v !== "" && v != null))}`),
  ficha: (id) => pedir("GET", lead(id)),
  cambiarEtapa: (id, etapa) => pedir("PATCH", lead(id), { etapa }),
  agregarNota: (id, texto) => pedir("POST", `${lead(id)}/notas`, { texto }),
  borrarNota: (id, nota) => pedir("DELETE", `${lead(id)}/notas/${encodeURIComponent(nota)}`),
  borrarCliente: (id) => pedir("DELETE", lead(id)),
  controlChat: (id, activo) => pedir("PUT", `${lead(id)}/control`, { activo }),
  responderChat: (id, texto) => pedir("POST", `${lead(id)}/mensajes`, { texto }),
  agenda: (dias) => pedir("GET", `/api/admin/agenda?dias=${dias}`),
  guardarHorario: (horario) => pedir("PUT", "/api/admin/agenda/horario", { horario }),
  bloquear: (datos) => pedir("POST", "/api/admin/agenda/bloqueos", datos),
  quitarBloqueo: (id) => pedir("DELETE", `/api/admin/agenda/bloqueos/${encodeURIComponent(id)}`),
  metricas: (dias) => pedir("GET", `/api/admin/metricas?dias=${dias}`),
  servicios: () => pedir("GET", "/api/admin/servicios"),
  guardarServicios: (servicios) => pedir("PUT", "/api/admin/servicios", { servicios }),
  portafolio: () => pedir("GET", "/api/admin/portafolio"),
  guardarPortafolio: (casos) => pedir("PUT", "/api/admin/portafolio", { casos }),
  reglas: () => pedir("GET", "/api/admin/reglas"),
  guardarReglas: (cambios) => pedir("PUT", "/api/admin/reglas", { cambios }),
  probarReglas: (datos) => pedir("POST", "/api/admin/reglas/probar", datos),
  propuestas: (id) => pedir("GET", `${lead(id)}/propuestas`),
  crearPropuesta: (id, datos) => pedir("POST", `${lead(id)}/propuestas`, datos),
  guardarPropuesta: (id, datos) => pedir("PUT", `/api/admin/propuestas/${encodeURIComponent(id)}`, datos),
  enviarPropuesta: (id) => pedir("POST", `/api/admin/propuestas/${encodeURIComponent(id)}/enviar`),
  aceptarPropuesta: (id) => pedir("POST", `/api/admin/propuestas/${encodeURIComponent(id)}/aceptar`),
  borrarPropuesta: (id) => pedir("DELETE", `/api/admin/propuestas/${encodeURIComponent(id)}`),
  proyectos: () => pedir("GET", "/api/admin/proyectos"),
  proyecto: (id) => pedir("GET", `/api/admin/proyectos/${encodeURIComponent(id)}`),
  cambiarProyecto: (id, cambios) => pedir("PATCH", `/api/admin/proyectos/${encodeURIComponent(id)}`, cambios),
  responderSolicitud: (id, datos) => pedir("PATCH", `/api/admin/solicitudes/${encodeURIComponent(id)}`, datos),
  publicarResena: (proyecto, publicada) => pedir("PUT", `/api/admin/resenas/${encodeURIComponent(proyecto)}`, { publicada }),
  salud: () => pedir("GET", "/api/admin/salud"),
  /** Enlace de descarga (GET con la cookie de sesión): respeta los filtros de la bandeja. */
  enlaceExportar: (filtro) => `/api/admin/exportar/clientes.csv?${new URLSearchParams(Object.entries(filtro).filter(([, v]) => v !== "" && v != null))}`,
  cancelarCita: (id) => pedir("POST", `/api/admin/citas/${encodeURIComponent(id)}/cancelar`),
};
