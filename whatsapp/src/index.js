// Canal WhatsApp de CreaThor: une un número secundario con el asistente del gateway.
import { Atencion } from "./atencion.js";
import { leerConfig } from "./config.js";
import { conectar } from "./conexion.js";
import { Gateway } from "./gateway.js";
import { PaginaQr } from "./pagina_qr.js";
import { crearFiltro } from "./permitidos.js";
import { Sesiones } from "./sesiones.js";

const config = leerConfig();
const log = {
  info: (m) => console.log(`[whatsapp] ${m}`),
  warn: (m) => console.warn(`[whatsapp] ${m}`),
  error: (m) => console.error(`[whatsapp] ${m?.stack || m}`),
};

const pagina = new PaginaQr();
pagina.iniciar(config.puertoQr, log);
if (!config.permitidos) log.warn("WHATSAPP_PERMITIDOS vacío: responderá a cualquier número.");

const atencion = new Atencion({
  gateway: new Gateway(config.gatewayUrl),
  sesiones: new Sesiones(config.carpetaDatos),
  permitido: crearFiltro(config.permitidos),
  log,
});

await conectar({ carpetaDatos: config.carpetaDatos, nivelLog: config.nivelLog, atencion, pagina, log });
