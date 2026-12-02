// Texto que acompaña el PDF de la cotización cuando se entrega por WhatsApp o Telegram.
import type { CotizacionEntregable } from "../app";
import { formatearCop } from "../dominio/texto";

export function leyendaCotizacion(c: CotizacionEntregable): string {
  return (
    `📄 Tu cotización ${c.id} · ${c.servicio}\n` +
    `${formatearCop(c.precio_min_cop)} a ${formatearCop(c.precio_max_cop)} COP · ${c.semanas} semanas aprox.\n\n` +
    `Ver el detalle, compartirla o agendar: ${c.url}`
  );
}
