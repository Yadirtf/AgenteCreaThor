# Guía personal · Parte 4 (tolerancia a fallos, escalado y otros entornos)

Para el **integrante C**. Diapositivas **13 a 16** de la presentación (unos 5 minutos). Cada
concepto está explicado **desde cero**, con **para qué sirve en AgenteCreaThor** y **por qué se
decidió así**. El guion literal está en las notas del orador de cada diapositiva.

Cómo usarla: lee primero la **chuleta** del final, luego los conceptos, y ensaya con cronómetro.
El integrante A ejecuta los comandos; tú le das la señal y narras lo que pasa.

## Guion resumido

| Diapositiva | Qué dices | Señal a A | Tiempo |
| --- | --- | --- | --- |
| 13 · Caos | «Ninguna caída deja al cliente sin respuesta; lo probamos en vivo» | `./chaos/caer.sh catalogo` y cotizar → `caer.sh notificaciones` + `make simular N=20` → `restaurar.sh` → `caer.sh notificaciones-1` | 2 min |
| 14 · Escalado | Particiones = límite de réplicas; qué ya escala y qué falta | Logs: «particiones asignadas» | 1 min 15 s |
| 15 · Otros entornos | Tres comandos, versiones fijas, variables de entorno, CI | — | 1 min |
| 16 · Cierre | Separar lo que espera de lo que avisa; gracias | `./chaos/restaurar.sh` | 30 s |

## Conceptos de tolerancia a fallos, desde cero

### 1. Fallo parcial y degradación elegante
- **Fallo parcial:** en un sistema distribuido, una parte falla y las demás siguen.
- **Degradación elegante:** cuando algo falla, el sistema ofrece una versión reducida en lugar de
  un error.
- **En el sistema:** si la agenda cae, el agente pide el horario preferido y escala al ingeniero
  (`gateway/conversacion/pasos_cierre.py`). Si el catálogo cae, cotiza con la caché.
- **Por qué:** la regla del proyecto ([ADR 0008](adr/0008-resiliencia.md)): ninguna caída deja al
  cliente sin respuesta.

### 2. Ingeniería del caos
- **Qué es:** apagar componentes a propósito para comprobar que el sistema aguanta.
- **En el sistema:** `chaos/caer.sh <servicio>` hace `docker compose stop` (o detiene una réplica
  concreta con `notificaciones-N`) y `chaos/restaurar.sh` levanta todo.

| Escenario | Qué se ve | Mecanismo |
| --- | --- | --- |
| `catalogo` | Cotiza igual y avisa «precio de caché» | Deadline 2 s + 3 reintentos + circuit breaker (3 fallos, 30 s) + caché Redis |
| `notificaciones` | El lag sube en el panel; al restaurar baja a 0 | Kafka guarda los eventos; commit después de procesar |
| `notificaciones-1` | La réplica viva toma las 3 particiones | Rebalanceo del consumer group |
| `agenda` | Pide el horario preferido y escala | Degradación elegante |
| `crm` | Los leads quedan en cola y se reintentan cada 10 s | `gateway/pendientes.py`, registro idempotente por `lead_id` |

### 3. Circuit breaker (resumen)
- Fusible entre servicios: tras 3 fallos seguidos deja de llamar 30 s y usa el plan B; luego prueba
  una llamada y, si funciona, se cierra (`cotizador/adaptadores/catalogo_grpc.py`).

### 4. Lag y rebalanceo (resumen)
- **Lag:** mensajes escritos que el grupo aún no procesó. El panel lo calcula
  (`gateway/estado_sistema.py`).
- **Rebalanceo:** cuando una réplica entra o sale del grupo, Kafka redistribuye las particiones.
  Lo no confirmado se reentrega y la idempotencia (Redis) evita avisos dobles.

### 5. Health checks y panel
- **Qué es:** una sonda que pregunta a cada servicio si está vivo: `grpc.health.v1` para gRPC,
  `/health` para REST.
- **En el sistema:** cada contenedor tiene `healthcheck` en `docker-compose.yml`; el panel
  (`/panel.html`) muestra verde/rojo y el lag de Kafka.

### 6. Reconexión rápida
- gRPC espera hasta 120 s para reconectar tras una caída; lo limitamos a 2 s
  (`comun/grpc_util.py`), por eso al restaurar todo se recupera solo.

## Conceptos de escalado, desde cero

### 1. Escalado vertical vs horizontal
- **Vertical:** una máquina más grande. **Horizontal:** más copias (réplicas) del mismo servicio.
- **En el sistema:** escalamos horizontalmente notificaciones: `make escalar` =
  `docker compose up -d --no-recreate --scale notificaciones=2`.

### 2. Particiones como límite de paralelismo
- Dentro de un consumer group, cada partición la lee **una sola** réplica. Con 3 particiones, como
  máximo 3 réplicas trabajan; una cuarta queda en espera (sirve de respaldo).
- Para más paralelismo: más particiones en `ventas.eventos` (se crean en `kafka-init` del compose).

### 3. Servicios sin estado
- **Qué es:** el servicio no guarda datos en su memoria entre peticiones; cualquier réplica puede
  atender cualquier petición.
- **En el sistema:** los datos viven en PostgreSQL, Redis o Kafka. **Excepción:** las sesiones del
  chat del gateway están en memoria (`gateway/conversacion/sesion.py`).

### 4. Por qué la agenda puede tener varias réplicas
- Un **índice único parcial** en PostgreSQL impide dos citas activas a la misma hora. Si dos réplicas
  intentan reservar la misma hora, la base acepta una y la otra recibe 409. La base es el árbitro.

### 5. Recordatorios sin duplicar
- Los seguimientos a 48 h están en un ZSET de Redis; la réplica que logra borrar el lead (`ZREM`) es
  la única que envía el recordatorio (`notificaciones/adaptadores/seguimientos.py`).

### 6. Lo que falta para escalar el resto (ser honestos)
- `catalogo`, `cotizador` y `gateway` publican un puerto fijo al host (50051, 50052, 8080): con
  `--scale` chocarían. Se quita esa publicación y se pone un balanceador.
- **gRPC usa conexiones HTTP/2 largas:** un balanceador de red simple manda todo a una réplica. Se
  necesita balanceo del lado del cliente (`round_robin` con DNS) o un proxy L7 como **Envoy**.
- **Gateway:** pasar las sesiones a Redis y poner varias réplicas detrás de un balanceador.
- **Kafka:** de 1 a 3 brokers con factor de replicación 3, y **patrón outbox** (guardar el evento en
  la misma transacción que el dato y publicarlo después).

## Conceptos de replicación en otros entornos

### 1. Infraestructura reproducible
- `git clone` → `cp .env.example .env` → `make up`. Igual en Ubuntu, Windows con WSL2 y macOS
  ([guía de instalación](guia-instalacion.md)).
- **Versiones fijas:** `apache/kafka:3.8.0`, `postgres:16-alpine`, `redis:7-alpine`,
  `provectuslabs/kafka-ui:v0.7.2`; dependencias exactas en `uv.lock`.
- **Sin internet:** `make pull` antes, con buena conexión.

### 2. Configuración por variables de entorno (12-factor)
- **Qué es:** el código es el mismo en todos los entornos; lo que cambia (direcciones, credenciales)
  se pasa por variables de entorno.
- **En el sistema:** `CATALOGO_DATABASE_URL`, `COTIZADOR_KAFKA_BOOTSTRAP`, `TOKEN_INTERNO`,
  `TELEGRAM_TOKEN`… Los secretos van en `.env`, que nunca se sube al repositorio.

### 3. Arranque ordenado
- `depends_on` con condición: los servicios esperan a que Kafka esté sano, los tópicos creados y
  PostgreSQL listo. El gateway no espera a nadie a propósito: arranca aunque falte un servicio.

### 4. Integración continua (CI)
- GitHub Actions en cada cambio: lint (ruff), tipos (mypy estricto), pruebas unitarias, pruebas de
  integración con PostgreSQL y Kafka reales, pruebas del canal WhatsApp y auditoría de dependencias.

### 5. A la nube
- Opción simple: una VM Linux con Docker Compose. Opción escalable: Kubernetes, un `Deployment` por
  servicio, `HorizontalPodAutoscaler` para réplicas, Kafka y PostgreSQL gestionados.

## Preguntas probables

| Pregunta | Respuesta corta |
| --- | --- |
| ¿Cuál es el punto único de falla? | En local: un broker Kafka, un PostgreSQL y un Redis. En producción se replican. |
| ¿Qué pasa si se cae Kafka? | Cotizar y agendar siguen; los avisos de ese momento se pierden. Mejora: 3 brokers + outbox. |
| ¿Cuántas réplicas de notificaciones pueden trabajar? | 3, una por partición; una cuarta queda en espera. |
| ¿Por qué no escalan el cotizador igual? | Puede, no guarda estado, pero falta quitar el puerto fijo y balancear gRPC con Envoy o del lado del cliente. |
| ¿Qué impide escalar el gateway? | Las sesiones del chat en memoria; se pasan a Redis. |
| ¿Se pierden datos al reiniciar? | No: PostgreSQL tiene volumen; `make down` conserva los datos. |
| ¿Cómo lo llevan a producción? | Mismas imágenes en una VM o Kubernetes; configuración por variables; TLS entre servicios. |
| ¿Qué es el patrón outbox? | Guardar el evento en la misma transacción que el dato y publicarlo después: nunca hay dato sin evento. |
| ¿Hay seguridad entre servicios? | Token interno en las APIs REST; sin TLS dentro de la red de Docker. Producción: mTLS. |

## Chuleta

- Regla: **ninguna caída deja al cliente sin respuesta**.
- Caos: catálogo (caché) · notificaciones (lag sube y baja) · réplica (rebalanceo) · agenda
  (horario preferido) · CRM (cola de pendientes).
- Escalar: `make escalar`; particiones = máximo de réplicas activas; datos fuera de la memoria;
  índice único en agenda; `ZREM` en recordatorios.
- Falta: sesiones del gateway en Redis, Envoy para gRPC, 3 brokers + outbox, mTLS.
- Replicar: 3 comandos, versiones fijas, variables de entorno, healthchecks, CI.
