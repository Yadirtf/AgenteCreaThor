# AgenteCreaThor · VendeBot

Agente comercial que atiende prospectos, cotiza con un **motor de reglas auditable**, agenda
reuniones y avisa al ingeniero cuando hay un cliente listo para cerrar. Detrás corren
**5 microservicios** comunicados por **gRPC** (síncrono) y **Kafka** (eventos).

Proyecto para **Sistemas Distribuidos**, **Sistemas Expertos** y uso real.
La propuesta completa está en [`docs/propuesta.md`](docs/propuesta.md).

[![CI](https://github.com/Yadirtf/AgenteCreaThor/actions/workflows/ci.yml/badge.svg)](https://github.com/Yadirtf/AgenteCreaThor/actions/workflows/ci.yml)

## Arquitectura

```mermaid
flowchart LR
  cliente((Cliente)) --> web[Web + chat]
  web --> gateway[gateway / agente]
  gateway -- gRPC --> catalogo[ms-catalogo]
  gateway -- gRPC --> cotizador[ms-cotizador<br/>motor de reglas]
  cotizador -- gRPC --> catalogo
  gateway -- REST --> crm[ms-crm]
  gateway -- REST --> agenda[ms-agenda]
  cotizador -. evento .-> kafka[(Kafka<br/>ventas.eventos)]
  crm -. evento .-> kafka
  agenda -. evento .-> kafka
  kafka -. consume .-> notificaciones[ms-notificaciones x2]
  kafka -. consume .-> crm
```

Línea continua: quien llama espera la respuesta. Punteada: evento que se procesa después.

## Sistema experto

| Componente clásico | Dónde está |
| --- | --- |
| Base de conocimiento | Reglas YAML validadas (`services/cotizador/conocimiento/`) + catálogo |
| Memoria de trabajo | [`hechos.py`](libs/motor_inferencia/src/motor_inferencia/hechos.py) |
| Motor de inferencia | Encadenamiento hacia adelante: [`motor.py`](libs/motor_inferencia/src/motor_inferencia/motor.py) |
| Resolución de conflictos | Prioridad + orden, refracción: [`agenda.py`](libs/motor_inferencia/src/motor_inferencia/agenda.py) |
| Módulo de explicación | Traza y «¿por qué?»: [`explicacion.py`](libs/motor_inferencia/src/motor_inferencia/explicacion.py) |
| Adquisición de conocimiento | Esquema estricto del YAML: [`esquema.py`](libs/motor_inferencia/src/motor_inferencia/esquema.py) |

## Estructura

```text
libs/motor_inferencia/   motor de inferencia genérico (sin I/O)
services/                microservicios (dominio / puertos / adaptadores)
docs/adr/                decisiones de arquitectura y sus trade-offs
.github/workflows/       CI: lint, tipos, pruebas, auditoría de dependencias
```

## Requisitos

- Python 3.12 y [uv](https://docs.astral.sh/uv/) (`pip install uv`)
- Docker con Compose v2 (para levantar el sistema completo)

## Uso rápido

```bash
make instalar   # dependencias exactas desde uv.lock
make test       # pruebas unitarias
make lint tipos # estilo, seguridad y tipos
```

## Decisiones técnicas

Ver [`docs/adr/`](docs/adr/README.md): microservicios y hexagonal, gRPC vs REST, Kafka vs
RabbitMQ, motor de reglas propio vs `experta` vs LLM, PostgreSQL con esquemas, monorepo con uv.

## Flujo de trabajo

Issues por fase con épicas, PRs con Conventional Commits y CI obligatorio. Los artefactos de CI se
borran a las 24 h (`retention-days: 1`). Ver [`CONTRIBUTING.md`](CONTRIBUTING.md).
