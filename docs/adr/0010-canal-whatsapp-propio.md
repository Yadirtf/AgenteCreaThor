# ADR 0010: Canal WhatsApp con puente propio (Baileys) sobre el mismo asistente

- Estado: aceptada (2026-11-30)

## Contexto
El plan original conectaba WhatsApp a través de Hermes Agent. Eso agrega otro LLM, otra
configuración y otro proceso en el equipo del ingeniero, con una conversación distinta a la
del sitio web. Ya existe un asistente probado en el gateway (LLM + motor de reglas + respaldo
guiado, ADR 0009).

## Decisión
- Un contenedor pequeño `whatsapp/` (Node 22 + Baileys) vincula un **número secundario** por QR
  y reenvía cada mensaje de texto a `POST /api/chat` del gateway, con `canal=whatsapp` y el
  teléfono del cliente. Responde con la misma conversación que la web.
- Opcional (perfil de Compose `whatsapp`): el sistema funciona igual sin él.
- `WHATSAPP_PERMITIDOS` limita qué números reciben respuesta durante las pruebas.
- La sesión vinculada vive en un volumen de Docker, nunca en el repositorio.
- Hermes queda como alternativa (mismas herramientas por MCP) para quien lo prefiera.

## Consecuencias
- (+) Un solo cerebro para web y WhatsApp: mismas reglas, consentimiento y avisos.
- (+) El CRM registra el canal y el teléfono sin preguntarlo.
- (−) Baileys usa el protocolo de WhatsApp Web, no es oficial: Meta puede bloquear el número.
  Por eso se usa un número secundario. En producción se migra a **WhatsApp Cloud API**:
  solo cambia este puente (webhook en vez de socket); el gateway no cambia.
- (−) Un componente en Node dentro de un monorepo Python (tiene su propio job de CI).
