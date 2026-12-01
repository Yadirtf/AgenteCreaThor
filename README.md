# AgenteCreaThor · VendeBot

[![CI](https://github.com/Yadirtf/AgenteCreaThor/actions/workflows/ci.yml/badge.svg)](https://github.com/Yadirtf/AgenteCreaThor/actions/workflows/ci.yml)

Agente comercial que atiende prospectos 24/7: recomienda un servicio, **cotiza con un motor de
reglas auditable** (nunca inventa precios), agenda reuniones y avisa al ingeniero cuando hay un
cliente listo para cerrar. Detrás corren **5 microservicios** comunicados por **gRPC** (síncrono)
y **Kafka** (eventos), y todo se levanta con un comando.

Proyecto para **Sistemas Distribuidos**, **Sistemas Expertos** y uso real.
Propuesta completa: [`docs/propuesta.md`](docs/propuesta.md).

![Cotización explicada en el chat](docs/evidencias/web/02-cotizacion-explicada.png)

## Inicio rápido

Requisitos: Docker con Compose v2 (8 GB de RAM recomendados). Para desarrollo: Python 3.12 y
[uv](https://docs.astral.sh/uv/).

```bash
cp .env.example .env     # token interno, Telegram, clave del LLM
make up                  # construye y levanta los 13 contenedores
make escalar             # 2 instancias de notificaciones en el mismo grupo
```

| Qué | Dónde |
| --- | --- |
| Sitio + chat del asistente | http://localhost:8080 |
| Panel de estado (verde/rojo, lag de Kafka) | http://localhost:8080/panel.html |
| Kafka UI | http://localhost:8090 |
| Servidor MCP para Hermes | http://localhost:8080/mcp/ |
| Vincular WhatsApp (`make whatsapp`) | http://localhost:8091 |
| gRPC catálogo / cotizador | `localhost:50051` / `localhost:50052` |

Sin conexión el día de la demo: ejecuta `make pull` antes con buena conexión.

**¿Para uso personal sin servidores?** La carpeta [`cloudflare/`](cloudflare/README.md) tiene una
versión ligera en un solo Cloudflare Worker (capa gratuita): sitio, chat, motor de reglas,
agenda y avisos por Telegram, con su guía de despliegue ([ADR 0013](docs/adr/0013-version-cloudflare.md)).

**¿Primera vez?** Sigue la [guía de instalación paso a paso](docs/guia-instalacion.md)
(Windows con WSL2, Linux y macOS, verificación y solución de problemas).

## Arquitectura

```mermaid
flowchart LR
  cliente((Cliente)) --> web[Web + chat guiado]
  wa[WhatsApp<br/>número secundario] -- REST --> gateway
  hermes[Hermes opcional] -- MCP --> gateway
  web --> gateway[gateway<br/>herramientas del agente]
  gateway -- gRPC --> catalogo[ms-catalogo]
  gateway -- gRPC --> cotizador[ms-cotizador<br/>motor de reglas]
  cotizador -- gRPC + circuit breaker --> catalogo
  cotizador -. caché .-> redis[(Redis)]
  gateway -- REST --> crm[ms-crm<br/>calificación por reglas]
  gateway -- REST --> agenda[ms-agenda]
  cotizador -. evento .-> kafka[(Kafka<br/>ventas.eventos x3)]
  crm -. evento .-> kafka
  agenda -. evento .-> kafka
  kafka -. grupo-notificaciones .-> notificaciones[ms-notificaciones x2]
  kafka -. grupo-crm .-> crm
  notificaciones --> ingeniero((Ingeniero<br/>Telegram))
```

Línea continua: quien llama espera la respuesta (gRPC/REST con deadline y plan B).
Punteada: evento que se procesa después (Kafka). Regla: *si necesito la respuesta para seguir,
gRPC; si solo aviso que algo pasó, Kafka* ([ADR 0002](docs/adr/0002-grpc-interno-rest-externo.md)).

| Servicio | Responsabilidad | Expone | Publica | Consume |
| --- | --- | --- | --- | --- |
| ms-catalogo | Servicios, precios base, tiempos | gRPC unary + server-streaming | — | — |
| ms-cotizador | Sistema experto de precios | gRPC `Cotizar` | `cotizacion.generada` | — |
| ms-crm | Leads, embudo, calificación por reglas | REST | `lead.creado`, `lead.calificado` | `cotizacion.generada`, `cita.*` |
| ms-agenda | Disponibilidad y reservas | REST | `cita.agendada`, `cita.cancelada` | — |
| ms-notificaciones | Avisos al ingeniero con PDF de la cotización y seguimiento a 48 h (idempotente, DLQ) | `/health` | `notificacion.enviada` | `lead.calificado`, `cotizacion.generada`, `cita.*` |
| gateway | Herramientas del agente, chat (LLM + respaldo guiado), panel, MCP | HTTP | — | — |
| operador | Autocuración: reinicia las réplicas *unhealthy* de una lista blanca ([ADR 0012](docs/adr/0012-autorecuperacion.md)) | — | — | — |
| whatsapp (opcional) | Canal WhatsApp con número secundario (Node + Baileys) | QR en :8091 | — | — |

Cada servicio sigue una **arquitectura hexagonal ligera**: `dominio.py` (reglas puras),
`puertos.py` (interfaces), `casos_uso.py` y `adaptadores/` (gRPC, REST, Kafka, PostgreSQL, Redis).

## Sistema experto

El LLM conversa; **el motor de reglas decide** ([ADR 0004](docs/adr/0004-motor-de-reglas-propio.md)).

| Componente clásico | Implementación |
| --- | --- |
| Base de conocimiento | [`reglas_precio.yaml`](services/cotizador/src/cotizador/conocimiento/reglas_precio.yaml) (13 reglas) y [`reglas_calificacion.yaml`](services/crm/src/crm/conocimiento/reglas_calificacion.yaml) (9 reglas) |
| Memoria de trabajo | [`hechos.py`](libs/motor_inferencia/src/motor_inferencia/hechos.py) |
| Motor de inferencia | Encadenamiento hacia adelante: [`motor.py`](libs/motor_inferencia/src/motor_inferencia/motor.py) |
| Resolución de conflictos | Prioridad + orden y refracción: [`agenda.py`](libs/motor_inferencia/src/motor_inferencia/agenda.py) |
| Módulo de explicación | [`explicacion.py`](libs/motor_inferencia/src/motor_inferencia/explicacion.py): «P01: +20 % por pasarela de pagos» |
| Adquisición de conocimiento | YAML editable validado con esquema estricto: [`esquema.py`](libs/motor_inferencia/src/motor_inferencia/esquema.py) |
| Interfaz | Chat web con LLM (respaldo guiado sin LLM, [ADR 0009](docs/adr/0009-llm-en-el-chat-web.md)) y WhatsApp con número secundario ([ADR 0010](docs/adr/0010-canal-whatsapp-propio.md)) |

Ejemplo de encadenamiento: P01 (+20 % pagos) y P02 (+15 % usuarios) y P10 (+25 % urgencia)
suman 60 % → **P20** deduce *complejidad alta* → **P21** amplía el rango y **P22** pide revisión
humana.

## Tolerancia a fallos (demo de caos)

| # | Comando | Qué ve el cliente | Qué se muestra |
| --- | --- | --- | --- |
| 1 | `./chaos/caer.sh catalogo` | Su cotización, con nota de valores de referencia | Circuit breaker abierto, `catalogo_en_cache=true` |
| 2 | `./chaos/caer.sh notificaciones` + `make simular` | Nada cambia | Lag crece; al restaurar baja a 0 sin duplicar |
| 3 | `./chaos/caer.sh notificaciones-1` | Nada cambia | Rebalanceo de particiones |
| 4 | `./chaos/caer.sh agenda` | «Dime tu horario preferido y Yadir te escribe hoy» | Lead escalado con prioridad alta |
| 5 | `./chaos/caer.sh crm` | La conversación sigue | Lead en cola de pendientes; se registra al volver |
| 6 | Sin internet / sin LLM | El chat guiado sigue atendiendo | No depende de servicios externos |

`./chaos/restaurar.sh` vuelve todo a la normalidad. Guion completo: [`docs/demo.md`](docs/demo.md).
Salidas reales: [`docs/evidencias/`](docs/evidencias/README.md).

## Desarrollo

```bash
make instalar        # dependencias exactas desde uv.lock
make test            # pruebas (motor, reglas, gRPC extremo a extremo, API, escenarios de caos)
make lint tipos      # ruff (incluye reglas de seguridad) y mypy estricto
make proto           # regenera los stubs gRPC desde proto/
make cliente         # cliente de consola gRPC (unary + streaming)
make simular N=20    # ráfaga de eventos en Kafka
make ayuda           # todos los comandos
```

Estructura:

```text
libs/motor_inferencia/   motor de inferencia genérico (sin I/O)
libs/comun/              eventos Kafka, logs con correlation_id, helpers gRPC/HTTP
libs/contratos/          stubs gRPC generados desde proto/
services/<servicio>/     dominio · puertos · casos de uso · adaptadores · tests
whatsapp/                canal WhatsApp (Node + Baileys) sobre el chat del gateway
hermes/                  personalidad, skill y config MCP para Hermes Agent (opcional)
chaos/ tools/            scripts de caos, cliente gRPC, simulador de eventos
docs/adr/                decisiones de arquitectura y sus trade-offs
```

## Seguridad

- Sin secretos en el repositorio (`.env` ignorado, `.env.example` sin valores reales).
- Token interno entre gateway y APIs (comparación en tiempo constante), CORS restringido,
  límite de mensajes por sesión en el chat.
- Validación estricta de entradas (pydantic, `extra="forbid"`); lista blanca de requisitos para que
  el cliente no pueda inyectar hechos que alteren el precio; `yaml.safe_load`.
- SQL siempre parametrizado; un usuario de PostgreSQL por servicio, dueño solo de su esquema.
- Contenedores con usuario sin privilegios y límites de memoria.
- CI con `pip-audit`, reglas de seguridad de ruff y Dependabot.
- Consentimiento de datos obligatorio (Ley 1581 de 2012) antes de registrar un lead.

## Flujo de trabajo

Issues por fase con épicas, PRs con Conventional Commits y CI obligatorio (lint, tipos, pruebas,
auditoría, stubs al día). Los artefactos de CI se borran a las 24 h (`retention-days: 1`).
Ver [`CONTRIBUTING.md`](CONTRIBUTING.md) y las [decisiones técnicas](docs/adr/README.md).
Material para la sustentación: [`docs/sustentacion.md`](docs/sustentacion.md).
