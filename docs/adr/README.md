# Registro de decisiones de arquitectura (ADR)

Cada ADR documenta una decisión, su contexto, las alternativas descartadas y sus consecuencias.
Sirve como guion para la sustentación («¿por qué eligieron X y no Y?»).

| # | Decisión | Estado |
| --- | --- | --- |
| [0001](0001-microservicios-y-arquitectura-hexagonal.md) | 5 microservicios con arquitectura hexagonal ligera | Aceptada |
| [0002](0002-grpc-interno-rest-externo.md) | gRPC para llamadas internas síncronas, REST hacia afuera | Aceptada |
| [0003](0003-kafka-para-eventos.md) | Kafka (KRaft) para eventos de dominio | Aceptada |
| [0004](0004-motor-de-reglas-propio.md) | Motor de inferencia propio; el LLM conversa, las reglas deciden | Aceptada |
| [0005](0005-postgres-con-esquemas.md) | Un PostgreSQL con un esquema y un usuario por servicio | Aceptada |
| [0006](0006-monorepo-uv-y-ci.md) | Monorepo con uv workspace y CI con artefactos de 1 día | Aceptada |
| [0007](0007-gateway-conversacion-guiada-y-mcp.md) | Gateway con conversación guiada y herramientas MCP | Aceptada |
| [0008](0008-resiliencia.md) | Deadline, reintentos, circuit breaker, caché y DLQ | Aceptada |
| [0009](0009-llm-en-el-chat-web.md) | LLM en el chat web con herramientas y respaldo guiado | Aceptada |
| [0010](0010-canal-whatsapp-propio.md) | Canal WhatsApp con puente propio sobre el mismo asistente | Aceptada |
| [0011](0011-panel-admin-y-operador.md) | Panel administrativo y operador de Docker en lista blanca | Retirada |
| [0012](0012-autorecuperacion.md) | Autorecuperación: reinicio por Docker y autocuración de servicios colgados | Aceptada |
| [0013](0013-version-cloudflare.md) | Versión ligera en un solo Cloudflare Worker para uso personal | Aceptada |

Plantilla: copia [`0000-plantilla.md`](0000-plantilla.md).
