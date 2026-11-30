# ADR 0009: LLM en el chat web con herramientas y respaldo guiado

- Estado: aceptada (2026-11-30)

## Contexto
El chat guiado por botones funciona sin internet, pero en uso real se siente rígido. Queremos una
conversación natural en el sitio sin perder lo que hace confiable al sistema: precios auditables,
consentimiento de datos y tolerancia a fallos.

## Decisión
- El gateway llama a un LLM (OpenRouter, API compatible con OpenAI) con *tool calling*.
  Las herramientas son las mismas del servidor MCP (catálogo, cotizador, CRM, agenda, escalar).
- El LLM **solo conversa**. Precio, horarios y registro salen de las herramientas; el
  `lead_id` lo pone el gateway, y el ejecutor exige consentimiento antes de guardar datos y
  cliente registrado antes de cotizar o agendar (salvaguardas fuera del modelo).
- Si el LLM falla (sin red, sin saldo, error), esa sesión cambia al flujo guiado: el cliente
  nunca se queda sin respuesta. Sin clave configurada, todo el chat es guiado.

## Consecuencias
- (+) Conversación natural en la web y en WhatsApp (Hermes) con las mismas reglas.
- (+) El motor de reglas sigue siendo la única fuente de precios (Sistemas Expertos).
- (−) Costo por mensaje y latencia de 1–4 s; dependencia de un proveedor externo.
- (−) El historial vive en memoria del gateway: para escalar a varias réplicas iría a Redis.
