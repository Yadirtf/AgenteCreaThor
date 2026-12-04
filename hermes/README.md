# Agente Hermes (opcional)

> El canal WhatsApp ya está incluido en el repo (`make whatsapp`, ver
> [guía, sección 10](../docs/guia-instalacion.md) y [ADR 0010](../docs/adr/0010-canal-whatsapp-propio.md)).
> Hermes es una alternativa que usa las mismas herramientas por MCP.

> Versión 100 % por consola (sin Docker): ver [`consola/`](../consola/README.md).

El sistema funciona sin Hermes: el chat web usa la conversación guiada del gateway.
Hermes agrega conversación natural con un LLM y el canal de WhatsApp, usando **las mismas
herramientas** a través del servidor MCP del gateway (`http://localhost:8080/mcp/`).

## Pasos

1. Levanta el sistema: `make up`.
2. Instala Hermes Agent siguiendo su documentación: https://hermes-agent.nousresearch.com/docs
3. Copia la personalidad y la skill:
   ```bash
   cp hermes/SOUL.md ~/.hermes/SOUL.md
   cp -r hermes/skills/venta-guiada ~/.hermes/skills/
   ```
4. Agrega el bloque de `hermes/config.example.yaml` a `~/.hermes/config.yaml` y configura tu
   proveedor de modelo (OpenRouter con un modelo económico, u Ollama local).
5. WhatsApp: activa el gateway de mensajería de Hermes y vincula un **número secundario** por QR
   (integración no oficial: Meta puede bloquear el número). Limita los usuarios permitidos
   durante las pruebas. Para producción, migra a WhatsApp Cloud API.

## Por qué así

- El LLM conversa; el motor de reglas decide el precio (ADR 0004). Hermes nunca calcula precios.
- Si el LLM o internet fallan, el chat web guiado sigue atendiendo (escenario 6 de la demo).
