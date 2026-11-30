# 0007. Gateway con conversación guiada por reglas y herramientas MCP

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
El agente debe responder aunque falle el LLM o internet (demo en un salón con red inestable) y
nunca inventar precios. Hermes Agent consume herramientas por MCP.

## Decisión
- Un **gateway** concentra las 8 herramientas del agente. Las mismas funciones se exponen por
  MCP (para Hermes/WhatsApp) y las usa el chat web.
- El chat web es una **máquina de estados** (un archivo por grupo de pasos) que guía la venta
  con botones. No depende de un LLM: es a la vez la UX principal de la demo y el modo degradado.
- Cada herramienta devuelve errores estructurados `{disponible: false, alternativa}` en lugar de
  excepciones, para que cualquier agente (guiado o LLM) sepa cómo seguir.

## Alternativas consideradas
- **Solo LLM:** conversación más natural, pero si el LLM falla el cliente queda sin respuesta, y
  cada mensaje cuesta tokens.
- **Gateway que llama directamente a la base de datos:** rompe la propiedad de datos de cada
  microservicio.

## Consecuencias
- (+) La demo funciona sin internet; las respuestas son predecibles y probadas.
- (+) Agregar un canal (Telegram, Instagram) es otro adaptador sobre las mismas herramientas.
- (−) El modo guiado entiende poco texto libre; para eso está Hermes con LLM.
- (−) Las sesiones del chat viven en memoria del gateway: con varias instancias irían a Redis.
