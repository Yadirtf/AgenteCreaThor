// Textos del modo guiado: tono cercano, claro y honesto (nunca finge ser humano).
export const SALUDO =
  "¡Hola! 👋 Soy el asistente virtual de CreaThor (no soy una persona). Te ayudo a encontrar la solución para tu negocio, darte un precio orientativo y agendar una reunión.";
export const CONSENTIMIENTO =
  "Para ayudarte necesito guardar tu nombre y datos de contacto. ¿Autorizas el tratamiento de tus datos según la Ley 1581 de 2012?";
export const SIN_CONSENTIMIENTO =
  "Entendido, no guardaré tus datos. Puedes ver nuestros servicios aquí abajo o escribirle directamente a Yadir cuando quieras.";
export const PEDIR_NOMBRE = "¡Gracias! ¿Cómo te llamas?";
export const PEDIR_NECESIDAD =
  "Mucho gusto, {nombre}. Cuéntame de tu negocio y qué te gustaría resolver (por ejemplo: «tengo un hotel y quiero manejar las reservas»).";
export const ELEGIR_SERVICIO = "Por lo que me cuentas, estas opciones pueden servirte. ¿Cuál te interesa?";
export const DETALLE = "{nombre}: {descripcion} Precio base desde {precio} COP, unas {semanas} semanas.";
export const PREGUNTA_PAGOS = "¿Necesitas recibir pagos en línea (tarjeta, PSE, Nequi)?";
export const PREGUNTA_USUARIOS = "¿Cuántas personas lo usarían aproximadamente?";
export const PREGUNTA_URGENCIA = "¿Para cuándo lo necesitas?";
export const PREGUNTA_PRESUPUESTO = "¿Tienes un presupuesto aproximado en mente?";
export const PREGUNTA_DECISOR = "¿Eres tú quien toma la decisión de compra?";
export const PREGUNTA_TELEFONO = "¿A qué número de WhatsApp puede escribirte Yadir? (o toca «Omitir»)";
export const COTIZACION = "💰 Precio orientativo de {servicio}: entre {minimo} y {maximo} COP, en unas {semanas} semanas.";
export const POR_QUE = "Así lo calculé:";
export const ACLARACION = "Es un valor de referencia: Yadir te confirma el precio final en la reunión.";
export const QUE_SIGUE = "¿Quieres agendar una reunión con Yadir para afinar los detalles?";
export const ELEGIR_MODALIDAD = "¿Cómo prefieres la reunión? En persona solo si estás en Villagarzón o Mocoa.";
export const PREGUNTA_OTRO_MEDIO = "¿Por qué medio te queda mejor? (por ejemplo Teams, Telegram o correo)";
export const ELEGIR_HORARIO = "Estos son los próximos espacios libres (hora de Colombia):";
export const CITA_OK = "✅ ¡Listo! Reunión agendada para el {etiqueta} {como}. Yadir te escribirá antes.";
export const HORARIO_TOMADO = "Ese horario se acaba de ocupar 😅. Elige otro:";
export const AGENDA_CAIDA = "Ahora no puedo ver la agenda. Dime qué día y hora te queda mejor y Yadir te escribe hoy.";
export const HORARIO_ANOTADO = "Anotado: «{texto}». Yadir te escribirá hoy para confirmar. ¡Gracias!";
export const COTIZADOR_CAIDO = "Ahora no puedo calcular el precio exacto. El servicio parte de {precio} COP; Yadir te confirma el valor según tus requisitos.";
export const CATALOGO_CAIDO =
  "Ahora mismo no puedo consultar el catálogo. Desarrollamos apps Android y software y páginas web a la medida de tu negocio. ¿Quieres que Yadir te contacte?";
export const ESCALADO = "Le avisé a Yadir para que te escriba personalmente lo antes posible. 🙌";
export const DESPEDIDA = "¡Gracias por escribir! Si necesitas algo más, aquí estaré.";
export const NO_ENTENDI = "No te entendí bien. Puedes tocar una de las opciones:";
export const REINICIAR = "Empezar de nuevo";
export const HABLAR_HUMANO = "Hablar con Yadir";

/** «Hola {nombre}» + {nombre: "Ana"} → «Hola Ana». */
export function llenar(plantilla: string, valores: Record<string, unknown>): string {
  return plantilla.replace(/\{(\w+)\}/g, (_, k: string) => String(valores[k] ?? ""));
}
