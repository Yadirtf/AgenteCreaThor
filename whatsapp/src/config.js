// Configuración por variables de entorno.
export function leerConfig(env = process.env) {
  return {
    gatewayUrl: (env.GATEWAY_URL || "http://localhost:8080").replace(/\/$/, ""),
    permitidos: env.WHATSAPP_PERMITIDOS || "",
    carpetaDatos: env.WHATSAPP_DATOS || "./datos",
    puertoQr: Number(env.WHATSAPP_PUERTO || 8091),
    nivelLog: env.WHATSAPP_NIVEL_LOG || "warn",
  };
}
