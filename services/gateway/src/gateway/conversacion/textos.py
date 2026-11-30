"""Textos del agente: tono cercano, claro y honesto (nunca finge ser humano)."""

SALUDO = (
    "¡Hola! 👋 Soy el asistente virtual de Ing. Yadir (no soy una persona). "
    "Te ayudo a encontrar la solución para tu negocio, darte un precio orientativo "
    "y agendar una reunión."
)
CONSENTIMIENTO = (
    "Para ayudarte necesito guardar tu nombre y datos de contacto. "
    "¿Autorizas el tratamiento de tus datos según la Ley 1581 de 2012?"
)
SIN_CONSENTIMIENTO = (
    "Entendido, no guardaré tus datos. Puedes ver nuestros servicios aquí abajo "
    "o escribirle directamente a Yadir cuando quieras."
)
PEDIR_NOMBRE = "¡Gracias! ¿Cómo te llamas?"
PEDIR_NECESIDAD = (
    "Mucho gusto, {nombre}. Cuéntame de tu negocio y qué te gustaría resolver "
    "(por ejemplo: «tengo un hotel y quiero manejar las reservas»)."
)
ELEGIR_SERVICIO = "Por lo que me cuentas, estas opciones pueden servirte. ¿Cuál te interesa?"
DETALLE = "{nombre}: {descripcion} Precio base desde {precio} COP, unas {semanas} semanas."
PREGUNTA_PAGOS = "¿Necesitas recibir pagos en línea (tarjeta, PSE, Nequi)?"
PREGUNTA_USUARIOS = "¿Cuántas personas lo usarían aproximadamente?"
PREGUNTA_URGENCIA = "¿Para cuándo lo necesitas?"
PREGUNTA_PRESUPUESTO = "¿Tienes un presupuesto aproximado en mente?"
PREGUNTA_DECISOR = "¿Eres tú quien toma la decisión de compra?"
PREGUNTA_TELEFONO = "¿A qué número de WhatsApp puede escribirte Yadir? (o toca «Omitir»)"
COTIZACION = (
    "💰 Precio orientativo de {servicio}: entre {minimo} y {maximo} COP, en unas {semanas} semanas."
)
POR_QUE = "Así lo calculé:"
ACLARACION = "Es un valor de referencia: Yadir te confirma el precio final en la reunión."
EN_CACHE = "Nota: usé valores de referencia guardados; Yadir te confirma los actuales."
QUE_SIGUE = "¿Quieres agendar una reunión con Yadir para afinar los detalles?"
ELEGIR_HORARIO = "Estos son los próximos espacios libres (hora de Colombia):"
CITA_OK = (
    "✅ ¡Listo! Reunión agendada para el {etiqueta} por videollamada. Yadir te escribirá antes."
)
HORARIO_TOMADO = "Ese horario se acaba de ocupar 😅. Elige otro:"
AGENDA_CAIDA = (
    "Ahora no puedo ver la agenda. Dime qué día y hora te queda mejor y Yadir te escribe hoy."
)
HORARIO_ANOTADO = "Anotado: «{texto}». Yadir te escribirá hoy para confirmar. ¡Gracias!"
COTIZADOR_CAIDO = (
    "Ahora no puedo calcular el precio exacto. El servicio parte de {precio} COP; "
    "Yadir te confirma el valor según tus requisitos."
)
CATALOGO_CAIDO = (
    "Ahora mismo no puedo consultar el catálogo. Ofrecemos software hotelero, tiqueteras QR, "
    "landing pages con IA, apps Android y desarrollo a medida. ¿Quieres que Yadir te contacte?"
)
ESCALADO = "Le avisé a Yadir para que te escriba personalmente lo antes posible. 🙌"
DESPEDIDA = "¡Gracias por escribir! Si necesitas algo más, aquí estaré."
NO_ENTENDI = "No te entendí bien. Puedes tocar una de las opciones:"
REINICIAR = "Empezar de nuevo"
HABLAR_HUMANO = "Hablar con Yadir"
