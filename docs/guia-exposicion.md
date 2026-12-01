# Guía de exposición · AgenteCreaThor (Sistemas Distribuidos)

Guía para que los **4 integrantes** (uno en la demo y tres exponiendo) presenten el sistema en unos **20 minutos** más preguntas.
Cada parte dice **qué decir**, **qué mostrar** y **cuánto tiempo** usar. Todo lo que aparece
aquí está verificado contra el código del repositorio (se citan los archivos para que puedan
abrirlos si el jurado lo pide).

> Complementa a [`sustentacion.md`](sustentacion.md) (hilo general), [`demo.md`](demo.md) (guion
> de la demo minuto a minuto) y [`guia-instalacion.md`](guia-instalacion.md).

## Reparto rápido

| Quién | Qué hace | Tiempo |
| --- | --- | --- |
| Integrante A | **Demo en vivo** durante toda la exposición: maneja el equipo, habla con el agente y ejecuta los comandos que le piden | Todo |
| Integrante B | Parte 1: problema, arquitectura y por qué estas tecnologías (incluye Ubuntu/WSL2) | 5 min |
| Inge | Parte 2: gRPC, contratos, deadlines y el recorrido de una cotización | 5 min |
| Inge | Parte 3: Kafka, particiones, consumer groups, idempotencia, DLQ **y la hora en el agendamiento** | 5 min |
| Integrante C | Parte 4: tolerancia a fallos, escalado y cómo replicarlo en otros entornos | 5 min |

Quien expone narra; el integrante A ejecuta lo que aparece en «Qué mostrar» de cada parte.
Guías personales, con cada concepto explicado desde cero:
[parte 1](guia-exposicion-parte-1.md) · [partes 2 y 3](guia-exposicion-partes-2-y-3.md) ·
[parte 4](guia-exposicion-parte-4.md) · [demo en vivo](guia-demo-en-vivo.md). Las diapositivas
llevan el guion de cada integrante en las notas del orador.

Preparación antes de entrar (lo hace quien maneja el equipo):

```bash
make pull            # con buena conexión, para no depender del internet del salón
make up              # 13 contenedores
make escalar         # 2 instancias de notificaciones (necesario para la parte 4)
```

Pestañas abiertas: sitio `http://localhost:8080`, panel `http://localhost:8080/panel.html`,
Kafka UI `http://localhost:8090`, y una terminal Ubuntu en la carpeta del proyecto.
**Plan B:** el video de respaldo. Si no hay internet, el chat sigue funcionando en modo guiado
(sin LLM) porque el precio lo calcula el motor de reglas local.

---

## Parte 1 · Problema, arquitectura y tecnologías (Integrante B, 5 min)

### Qué decir

**El problema (30 s).** Un desarrollador independiente pierde ventas porque no responde a tiempo.
AgenteCreaThor es un asistente comercial que atiende 24/7 por web, Telegram y WhatsApp: recomienda
un servicio, **cotiza con reglas auditables** (nunca inventa precios), agenda una reunión y avisa
al ingeniero solo cuando el cliente está listo.

**Por qué es un sistema distribuido (1 min).** No es una aplicación monolítica: son
**5 microservicios** + un gateway, cada uno en su propio contenedor, con su propia
responsabilidad y su propio esquema de base de datos. Se comunican por red, pueden fallar de forma
independiente y algunos se replican.

| Servicio | Qué hace | Cómo se comunica |
| --- | --- | --- |
| `catalogo` | Servicios, precios base y tiempos | Expone gRPC (unary + server-streaming) |
| `cotizador` | Sistema experto de precios | Expone gRPC `Cotizar`; llama a catálogo por gRPC; publica `cotizacion.generada` |
| `crm` | Leads y calificación por reglas | REST; publica `lead.*`; su consumidor (`crm-consumidor`) lee eventos |
| `agenda` | Disponibilidad y reservas | REST; publica `cita.agendada` / `cita.cancelada` |
| `notificaciones` | Avisos al ingeniero (Telegram + PDF) y seguimiento a 48 h | Consume de Kafka (2 réplicas); publica `notificacion.enviada` |
| `gateway` | Puerta de entrada: sitio, chat, panel, servidor MCP | HTTP hacia afuera; gRPC/REST hacia adentro |

Infraestructura: **Kafka 3.8 en modo KRaft** (sin ZooKeeper), **PostgreSQL 16**, **Redis 7** y
Kafka UI. Canal opcional de **WhatsApp** (Node + Baileys).

**La regla de diseño que explica todo (30 s).**
> «Si necesito la respuesta para seguir, uso **gRPC** (síncrono). Si solo aviso que algo ya
> pasó, uso **Kafka** (asíncrono).» ([ADR 0002](adr/0002-grpc-interno-rest-externo.md))

**Arquitectura interna de cada servicio (30 s).** Hexagonal ligera: `dominio.py` (reglas puras,
sin red ni base de datos), `puertos.py` (interfaces), `casos_uso.py` y `adaptadores/`
(gRPC, REST, Kafka, PostgreSQL, Redis). Por eso cada servicio tiene un adaptador **en memoria**
para las pruebas y uno **real** para producción ([ADR 0001](adr/0001-microservicios-y-arquitectura-hexagonal.md)).

**Por qué estas tecnologías (1 min 30 s).**

| Tecnología | Por qué la elegimos | Alternativa descartada y por qué |
| --- | --- | --- |
| **Python 3.12** | Mismo lenguaje para servicios y motor de inferencia; tipado estricto con mypy; librerías maduras de gRPC y Kafka | Java/Spring: más memoria por servicio y más código para el mismo resultado |
| **gRPC + Protocol Buffers** | Contrato tipado (`proto/`), binario y rápido sobre HTTP/2, deadlines nativos, streaming | REST/JSON interno: sin contrato estricto ni streaming; se deja REST solo donde es más simple (CRM, agenda) |
| **Apache Kafka (KRaft)** | Log durable y reproducible, particiones para paralelismo, consumer groups, varios consumidores leen el mismo evento | RabbitMQ: cola que borra el mensaje al consumirlo; no permite releer ni que dos grupos lean lo mismo tan fácil. KRaft quita ZooKeeper (un contenedor menos) |
| **FastAPI** | REST con validación automática (Pydantic), documentación OpenAPI gratis | Flask: validación manual |
| **PostgreSQL** | Transacciones, `TIMESTAMPTZ`, índices únicos parciales (evitan doble reserva) | MongoDB: no necesitamos documentos y perderíamos esas garantías |
| **Redis** | Caché del catálogo (plan B), registro de idempotencia y cola de seguimientos (ZSET) | Guardarlo en memoria del proceso: se pierde al reiniciar y no se comparte entre réplicas |
| **Docker Compose** | Todo el sistema con un comando, mismo resultado en cualquier máquina | Kubernetes: es el siguiente paso, pero desproporcionado para 8 GB de RAM |
| **uv + monorepo** | Versiones exactas en `uv.lock`; una sola imagen Docker parametrizada por servicio | pip + requirements: menos reproducible |

**Por qué Ubuntu / WSL2 (30 s).**
- Los contenedores Docker son **Linux**: en producción esto correría en un servidor Linux, así
  que desarrollamos en el mismo sistema que en producción.
- En Windows, Docker Desktop ya usa una máquina virtual Linux (WSL2); trabajar **dentro de Ubuntu**
  evita problemas de saltos de línea (`bad interpreter: /bin/bash^M`), permisos y rutas, y los
  scripts `make` y `chaos/*.sh` son bash.
- Los archivos dentro del sistema de archivos de Ubuntu (`~/proyectos`) son mucho más rápidos para
  Docker que los de `C:\`.
- Ubuntu es la distribución más usada en servidores y la que tiene más documentación; Linux,
  macOS y WSL2 se comportan igual con este proyecto.

### Qué mostrar
1. El diagrama de arquitectura del `README.md`.
2. `docker compose ps` → los 13 contenedores *healthy*.
3. El panel (`/panel.html`) en verde y Kafka UI con el tópico `ventas.eventos` de **3 particiones**.

### Frase de transición
«Ya vieron las piezas. Mi compañero va a mostrar cómo se hablan cuando necesitan respuesta
inmediata: gRPC.»

---

## Parte 2 · Comunicación síncrona: gRPC y el flujo de una cotización (Inge, 5 min)

### Qué decir

**Contratos primero (1 min).** Las interfaces están en `proto/contratos/v1/`:
- `CatalogoService.ObtenerServicio` (unary) y `ListarServicios` (**server-streaming**: el servidor
  envía los servicios uno a uno por la misma conexión).
- `CotizadorService.Cotizar` (unary).

`make proto` genera los *stubs* en `libs/contratos`. Cliente y servidor comparten el mismo contrato,
así que un cambio incompatible falla al compilar o en las pruebas, no en producción. La carpeta
`v1` permite versionar el contrato sin romper a los clientes viejos.

**Por qué gRPC y no REST entre servicios (45 s).** Protocol Buffers es binario (mensajes más
pequeños), HTTP/2 multiplexa muchas llamadas en una conexión, tiene **deadlines** y **códigos de
estado** estándar (`UNAVAILABLE`, `DEADLINE_EXCEEDED`, `NOT_FOUND`) y soporta streaming. Afuera
(navegador, WhatsApp) usamos HTTP/JSON porque es lo que entienden los clientes.

**Recorrido de una cotización (2 min).** Contarlo mientras se hace en el chat:
1. El cliente escribe en el chat → **gateway** (HTTP).
2. El gateway registra el lead en el **CRM** (REST con token interno). Si el CRM está caído, el lead
   queda en una cola de pendientes y se reintenta (`gateway/pendientes.py`).
3. El gateway llama a **cotizador** por gRPC con **deadline** (`gateway/clientes/grpc_servicios.py`).
4. El cotizador pide el servicio a **catálogo** por gRPC con deadline de 2 s, 3 reintentos con
   backoff y **circuit breaker** (`cotizador/adaptadores/catalogo_grpc.py`), y guarda la última
   copia en **Redis** como plan B.
5. El **motor de inferencia** propio (encadenamiento hacia adelante sobre `reglas_precio.yaml`)
   calcula el precio y explica qué reglas se activaron (P01, P02, P10, P20…).
6. El cotizador **publica** `cotizacion.generada` en Kafka y responde al gateway. El cliente ve la
   cotización; el aviso al ingeniero llega después, por Kafka (eso lo explica la parte 3).

**Trazabilidad (30 s).** Cada petición lleva un `correlation_id` que viaja en la metadata gRPC
(`comun/grpc_util.py`), en cabeceras HTTP y dentro de cada evento Kafka. Los logs son JSON con ese
id, así que en `make logs` se sigue una misma conversación a través de todos los servicios.

**El LLM no decide el precio (30 s).** Si hay clave de OpenRouter, el chat conversa con un LLM,
pero el LLM solo puede llamar **herramientas** que van a los microservicios; precios, plazos y
horarios salen siempre del motor y de la agenda ([ADR 0009](adr/0009-llm-en-el-chat-web.md)).

### Qué mostrar
1. En el chat: un dueño de hotel que quiere reservas, pagos en línea, 150 usuarios, urgente.
2. La cotización con las reglas activadas y su explicación.
3. Opcional: `make cliente` → llamada unary y **streaming** al catálogo desde consola.
4. `make logs` filtrando el mismo `correlation_id` en gateway, cotizador y catálogo.

### Frase de transición
«La cotización ya salió, pero el ingeniero todavía no se enteró. Eso pasa de forma asíncrona, con
Kafka.»

---

## Parte 3 · Kafka, eventos y el manejo de la hora en el agendamiento (Inge, 5 min)

### Qué decir: Kafka (2 min 30 s)

**El tópico.** `ventas.eventos` con **3 particiones** y `ventas.eventos.dlq` para mensajes que no se
pudieron procesar (los crea `kafka-init` en `docker-compose.yml`; la creación automática de tópicos
está desactivada a propósito).

**La clave de partición es `lead_id`** (`comun/eventos/kafka_productor.py`). Kafka garantiza
orden **dentro de una partición**, así que todos los eventos de un mismo cliente
(`lead.creado` → `cotizacion.generada` → `cita.agendada`) se procesan en orden, y clientes
distintos se reparten entre particiones y se procesan en paralelo.

**Sobre (envelope) versionado** (`comun/eventos/sobre.py`): `tipo`, `lead_id`, `datos`, `version`,
`evento_id` (UUID), `ocurrido_en` (UTC) y `correlation_id`.

**Productor:** `acks=all` + `enable.idempotence=true` → si hay reintentos de red, Kafka no guarda el
evento dos veces. Si Kafka está caído, la operación principal (cotizar, agendar) **no se cae**:
el evento se registra como no entregado.

**Consumer groups.** Hay dos grupos leyendo el **mismo** tópico, cada uno con su propia posición
(offset):
- `grupo-notificaciones` → avisos al ingeniero.
- `grupo-crm` → actualiza el embudo de ventas.

Dentro de un grupo, cada partición la lee **una sola** instancia; entre grupos, todos reciben todo.

**Garantía: al menos una vez** (`comun/eventos/consumidor.py`). El offset se confirma
manualmente **después** de procesar. Si una instancia muere a mitad, otra relee el mensaje. Por eso
los consumidores son **idempotentes**: notificaciones guarda el `evento_id` en Redis y si ya lo
vio lo ignora; el CRM registra por `lead_id`. Si un mensaje falla 3 veces (backoff exponencial)
o tiene formato inválido, va a la **DLQ** y no bloquea la partición.

### Qué decir: la hora en el agendamiento (2 min)

Esta es una pregunta casi segura del jurado. La respuesta corta:
> «Internamente todo se maneja en **UTC** con fechas *conscientes de zona horaria*; el horario de
> atención se define en **hora de Colombia (`America/Bogota`, UTC−5, sin horario de verano)** y así
> se le muestra al cliente. No dependemos de la zona horaria configurada en el servidor.»

El detalle, paso a paso:

1. **¿De dónde sale la hora actual?** Del **reloj del sistema** (el del host). Los contenedores
   no tienen reloj propio: comparten el kernel de la máquina, así que leen el mismo instante que el
   servidor (en WSL2, el de la VM Linux, que se sincroniza con Windows). La agenda lo pide con
   `datetime.now(UTC)` (`agenda/casos_uso.py`); el reloj se **inyecta** como parámetro, por eso en
   las pruebas se usa un reloj fijo.
2. **¿Qué zona horaria tiene el contenedor?** No se define `TZ` en `docker-compose.yml`, así que
   los contenedores están en **UTC**. **No importa**, porque el código nunca usa la hora local
   «ingenua» del sistema: siempre convierte explícitamente con `ZoneInfo("America/Bogota")`
   (`agenda/dominio.py`, constante `ZONA`), usando la base de datos de zonas IANA.
3. **Horario de atención** (`agenda/disponibilidad.py`): lunes a viernes 8, 9, 10, 14, 15 y 16 h;
   sábados 9 y 10 h; citas de 1 hora; **anticipación mínima de 2 horas**. Esas horas se interpretan
   en hora de Bogotá.
4. **Disponibilidad:** `GET /disponibilidad` genera los espacios en hora de Bogotá, descarta los
   ocupados y los que empiezan antes de `ahora + 2 h`, y los devuelve en ISO 8601 con desfase
   (p. ej. `2026-12-01T08:00:00-05:00`) más una etiqueta legible («martes 1/12 · 8:00 a. m.»). El
   chat dice siempre «hora de Colombia».
5. **Agendar:** `POST /citas` exige una fecha **con zona horaria** (`AwareDatetime` de Pydantic;
   una fecha sin zona se rechaza con 422). Se valida que sea en punto, dentro del horario y con 2 h
   de anticipación.
6. **Almacenamiento:** PostgreSQL guarda `inicio` como **`TIMESTAMPTZ`**, es decir, un instante
   absoluto (internamente en UTC). Al leer, se convierte de nuevo a hora de Bogotá.
7. **Doble reserva con varias réplicas:** un **índice único parcial** sobre `inicio` donde
   `estado = 'agendada'` (`agenda/adaptadores/postgres.py`). Si dos personas (o dos instancias de
   agenda) toman el mismo horario a la vez, la base de datos acepta solo una y la otra recibe
   **409 Conflict** → el chat responde «Ese horario se acaba de ocupar, elige otro». La base de
   datos es el árbitro, no la memoria de un proceso.
8. **El LLM sabe qué día es:** el prompt incluye «Hoy es …, hora de Colombia» calculado con
   `datetime.now(America/Bogota)` (`gateway/agente_llm/prompt.py`), para que entienda «mañana» o
   «el viernes».
9. **Eventos, logs y seguimiento:** `ocurrido_en` de cada evento y el campo `ts` de los logs van en
   **UTC** (estándar para correlacionar servicios). El seguimiento a 48 h guarda en un ZSET de Redis
   el instante de vencimiento como *timestamp* Unix, que no depende de zonas horarias.

**¿Y si el cliente está en otro país?** Ve los horarios con la etiqueta «hora de Colombia»; la
cita queda guardada como instante absoluto, así que convertirla a su zona sería solo un cambio de
presentación.

**¿Y si se despliega en un servidor en otra región (p. ej. EE. UU.)?** Funciona igual: el
servidor puede estar en UTC o en cualquier zona; lo único que importa es que su reloj esté
sincronizado (NTP).

### Qué mostrar
1. En el chat: «Sí, agendar reunión» → aparecen los espacios «hora de Colombia» → elegir uno.
2. `make logs` → `cita.agendada` publicada, consumida por notificaciones (y el aviso por Telegram
   si hay token), mismo `correlation_id`.
3. Kafka UI → el mensaje en una de las 3 particiones, con su clave `lead_id`.
4. Opcional: intentar el mismo horario desde otra pestaña → «Ese horario se acaba de ocupar».

### Frase de transición
«Todo esto funciona cuando todo está arriba. Ahora vamos a tumbar servicios a propósito y a
escalar.»

---

## Parte 4 · Tolerancia a fallos, escalado y replicación en otros entornos (Integrante C, 5 min)

### Qué decir: tolerancia a fallos (1 min 30 s, mientras corre la demo)

Regla: **ninguna caída de un microservicio deja al cliente sin respuesta**
([ADR 0008](adr/0008-resiliencia.md)).

| Escenario (`./chaos/caer.sh …`) | Qué pasa | Patrón |
| --- | --- | --- |
| `catalogo` | El cotizador sigue cotizando con la última copia en Redis y lo avisa | Deadline + reintentos + circuit breaker (3 fallos, 30 s) + caché |
| `notificaciones` (todas) | Los eventos se acumulan en Kafka; el **lag** crece en el panel. Al restaurar, baja a 0 sin perder ni duplicar | Log durable + commit manual + idempotencia |
| `notificaciones-1` (una réplica) | **Rebalanceo**: la instancia viva toma las 3 particiones | Consumer group |
| `agenda` | El chat pide el horario preferido y escala al ingeniero | Degradación elegante |
| `crm` | Los leads quedan en cola de pendientes y se reintentan | Reintento + idempotencia por `lead_id` |

`./chaos/restaurar.sh` levanta todo de nuevo. gRPC reintenta reconectar cada 2 s como máximo
(`comun/grpc_util.py`), así que el sistema se recupera solo en cuanto vuelve el servicio.

### Qué decir: cómo escala (1 min 30 s)

**Lo que ya se escala en la demo:** `make escalar` = `docker compose up -d --scale notificaciones=2`.
Las dos réplicas entran al mismo `grupo-notificaciones` y Kafka les reparte las 3 particiones
(p. ej. 2 + 1). En los logs aparece «particiones asignadas».

**El límite lo ponen las particiones:** con 3 particiones, como máximo **3 instancias** de un mismo
grupo trabajan a la vez; una cuarta queda en espera (sirve de respaldo). Para más paralelismo se
aumentan las particiones del tópico. Lo mismo aplica a `crm-consumidor` en `grupo-crm`.

**Por qué se puede escalar sin romper nada:**
- Los servicios **no guardan estado en memoria** (salvo las sesiones del chat en el gateway): el
  estado está en PostgreSQL, Redis o Kafka.
- La agenda puede tener varias réplicas porque la doble reserva la impide el índice único de
  PostgreSQL.
- Los seguimientos a 48 h se reparten sin duplicarse: la instancia que logra borrar el lead del ZSET
  de Redis (`ZREM`) es la única que lo envía.
- Los avisos no se duplican aunque Kafka reentregue: idempotencia por `evento_id`.

**Lo que haría falta para escalar el resto (ser honestos):**
- `catalogo`, `cotizador` y `gateway` publican un puerto fijo al host (50051, 50052, 8080), así
  que `--scale` chocaría por el puerto. Se quita esa publicación y se pone un balanceador.
- gRPC mantiene **una conexión HTTP/2 larga**, por eso un balanceo de red simple no reparte bien:
  se usa balanceo del lado del cliente (`round_robin` con DNS) o un proxy L7 (Envoy) o un
  service mesh.
- El gateway guarda las sesiones del chat en memoria → moverlas a Redis para tener varias réplicas
  detrás de un balanceador.
- Kafka: pasar de 1 a **3 brokers** con factor de replicación 3 y patrón *outbox*.
- PostgreSQL: cada servicio ya tiene su propio esquema y usuario, así que separarlo en bases
  distintas es cambiar una URL ([ADR 0005](adr/0005-postgres-con-esquemas.md)).

### Qué decir: replicar en otros entornos (1 min)

- **Un solo comando en cualquier máquina con Docker:** `git clone` → `cp .env.example .env` →
  `make up`. Igual en Ubuntu, Windows con WSL2 y macOS ([guía de instalación](guia-instalacion.md)).
- **Reproducible:** versiones fijas en todo: imágenes con etiqueta exacta (`apache/kafka:3.8.0`,
  `postgres:16-alpine`, `redis:7-alpine`), dependencias exactas en `uv.lock`, una sola imagen
  Python multietapa (`docker/python.Dockerfile`) que corre sin privilegios (usuario 10001).
- **Configuración por variables de entorno** (12-factor): cada servicio lee sus direcciones y
  credenciales del entorno (`CATALOGO_DATABASE_URL`, `COTIZADOR_KAFKA_BOOTSTRAP`, …). Para otro
  entorno se cambian variables, no código. Los secretos van en `.env`, que no se sube al repo.
- **Arranque ordenado:** `healthcheck` en cada contenedor y `depends_on` con condición (Kafka sano,
  tópicos creados, PostgreSQL listo).
- **Sin internet el día de la demo:** `make pull` antes.
- **Calidad automática:** CI en GitHub Actions con lint, tipos (mypy estricto) y pruebas
  ([ADR 0006](adr/0006-monorepo-uv-y-ci.md)); `make integracion` prueba contra PostgreSQL y Kafka
  reales.
- **A la nube / producción:** las mismas imágenes van a una VM con Docker o a Kubernetes (cada
  servicio → `Deployment`, réplicas → `replicas:` o autoscaler); Kafka y PostgreSQL gestionados.

### Qué mostrar
1. `./chaos/caer.sh catalogo` → volver a cotizar → aviso «precios de caché»; panel en rojo.
2. `./chaos/caer.sh notificaciones` + `make simular N=20` → el lag sube en el panel.
3. `./chaos/restaurar.sh` → el lag baja a 0.
4. `./chaos/caer.sh notificaciones-1` → logs: la otra instancia recibe las 3 particiones.
5. `./chaos/restaurar.sh` y cierre.

### Cierre (30 s, cualquiera)
«Si todo fuera síncrono, una sola caída tumbaría la conversación. Separando lo que necesita
respuesta (gRPC) de lo que solo avisa (Kafka), y con planes B en cada dependencia, el cliente
siempre recibe respuesta. Limitaciones conocidas y su mejora están en `sustentacion.md`.»

---

## Banco de preguntas del jurado

Se indica quién responde según el tema. Respuestas cortas: primero la idea,
luego el archivo si piden evidencia.

### Arquitectura y tecnologías (responde Integrante B)

**¿Por qué microservicios y no un monolito?**
Responsabilidades separadas que fallan y escalan por separado (notificaciones escala sin tocar
el cotizador). El costo es más complejidad de red, que mitigamos con contratos, deadlines y
observabilidad. Para un equipo pequeño un monolito modular también sería válido; lo elegimos por
el objetivo del curso y por la necesidad real de que una caída no tumbe el chat.

**¿Qué es la arquitectura hexagonal y qué ganan?**
El dominio no conoce la infraestructura; se conecta por puertos (interfaces). Ganamos pruebas
rápidas con adaptadores en memoria y poder cambiar PostgreSQL o Kafka sin tocar reglas de negocio.

**¿Por qué Kafka y no RabbitMQ?**
Kafka es un log durable: varios grupos leen el mismo evento de forma independiente (CRM y
notificaciones), se puede releer y el orden por cliente se garantiza con la clave. RabbitMQ es más
simple para colas de trabajo, pero el mensaje desaparece al consumirse.

**¿Qué es KRaft?**
El modo de Kafka que gestiona sus metadatos con su propio protocolo de consenso (Raft) en lugar de
ZooKeeper. Un contenedor menos y arranque más simple. En el compose, el mismo nodo es broker y
controller.

**¿Por qué un solo PostgreSQL si cada microservicio debería tener su base?**
Para ahorrar RAM en portátiles de 8 GB. Cada servicio tiene su **propio esquema y usuario** y no
lee tablas de otro; separarlo es cambiar la URL de conexión.

**¿Por qué Ubuntu/WSL2 y no Windows directamente?**
Los contenedores son Linux y producción sería Linux. Dentro de Ubuntu los scripts bash, `make`, los
saltos de línea y los permisos funcionan igual que en el servidor, y el disco de WSL2 es más rápido
para Docker que `C:\`.

**¿Por qué Python si es «lento»?**
El cuello de botella es la red y la base de datos, no la CPU. Python nos permite compartir el
motor de inferencia y tener tipado estricto con mypy.

### gRPC y REST (responde Inge)

**¿Qué ventajas tiene gRPC sobre REST?**
Contrato tipado (`.proto`), serialización binaria, HTTP/2 con multiplexación, deadlines y streaming
nativos, y generación de clientes.

**¿Qué tipos de llamada gRPC usan?**
Unary (`ObtenerServicio`, `Cotizar`) y server-streaming (`ListarServicios`). No usamos
client-streaming ni bidireccional porque no hay un caso que lo necesite.

**¿Qué es un deadline y qué pasa si se vence?**
El tiempo máximo que el cliente espera (2 s hacia catálogo). Si se vence, la llamada termina con
`DEADLINE_EXCEEDED`, se reintenta con backoff y, si sigue fallando, se abre el circuit breaker y se
usa la caché.

**¿Qué es un circuit breaker?**
Tras 3 fallos seguidos deja de llamar al servicio por 30 s (circuito abierto) y responde de
inmediato con el plan B. Evita saturar un servicio que ya está caído y que el cliente espere.

**¿Por qué el gateway usa REST hacia CRM y agenda y no gRPC?**
Son operaciones CRUD simples sin necesidad de streaming; FastAPI da validación y documentación
gratis. gRPC se reserva para el camino crítico de la cotización.

**¿Cómo versionan los contratos?**
Paquete `contratos.v1`. Cambios compatibles (agregar campos) se hacen en v1; uno incompatible
crearía `v2` y ambos convivirían mientras migran los clientes.

**¿Cómo siguen una petición entre servicios?**
`correlation_id` propagado en metadata gRPC, cabeceras HTTP y en el sobre de cada evento; logs JSON
con ese campo.

**¿Hay seguridad entre servicios?**
Las APIs internas exigen un token compartido; la red es interna de Docker y sin TLS. En producción:
mTLS (o service mesh) y un token por servicio / OAuth2 *client credentials*. Está en limitaciones.

### Kafka y eventos (responde Inge)

**¿Por qué 3 particiones?**
Permiten hasta 3 consumidores en paralelo por grupo; la demo usa 2 réplicas de notificaciones para
mostrar el reparto y el rebalanceo.

**¿Cómo garantizan el orden?**
Kafka ordena dentro de una partición; la clave es `lead_id`, así que los eventos de un cliente
siempre caen en la misma partición y se procesan en orden. Entre clientes no hace falta orden.

**¿Qué semántica de entrega usan: at-most-once, at-least-once o exactly-once?**
Al menos una vez (commit manual después de procesar) + consumidores idempotentes, que da el mismo
efecto observable que exactly-once para los avisos, con mucha menos complejidad que las
transacciones de Kafka.

**¿Qué pasa si un evento siempre falla?**
3 reintentos con backoff exponencial y luego va a `ventas.eventos.dlq` con el motivo en la
cabecera. La partición sigue avanzando.

**¿Qué es el lag y dónde lo ven?**
La diferencia entre el último offset escrito y el último confirmado por el grupo. El panel lo
calcula por grupo y partición (`gateway/estado_sistema.py`).

**¿Qué pasa si se cae Kafka?**
Cotizar y agendar siguen funcionando (el evento se registra como no entregado); los avisos de ese
momento se pierden en local. En producción: 3 brokers, réplica 3 y patrón *outbox* (guardar el
evento en la misma transacción que el dato y publicarlo después).

**¿Qué es un rebalanceo?**
Cuando una instancia entra o sale del grupo, Kafka redistribuye las particiones entre las vivas.
Los mensajes no confirmados se reentregan y la idempotencia evita duplicados.

### Hora y agendamiento (responde Inge)

**¿Qué hora toma el sistema: la del servidor?**
Toma el **instante** del reloj del servidor (los contenedores comparten el reloj del host) en
**UTC**, y lo convierte a **America/Bogota** para aplicar el horario de atención y mostrarlo. No
depende de la zona horaria configurada en el servidor (los contenedores están en UTC).

**¿En qué horario se agenda?**
Lunes a viernes 8–11 y 14–17, sábados 9–11, hora de Colombia; citas de 1 hora y con al menos 2 horas
de anticipación (`agenda/disponibilidad.py`).

**¿Cómo se guarda la hora en la base de datos?**
`TIMESTAMPTZ`: un instante absoluto. Se devuelve convertido a Bogotá con su desfase `-05:00`.

**¿Qué pasa si el servidor tiene mal la hora?**
Se ofrecerían espacios incorrectos: el reloj del host debe sincronizarse con NTP (en Linux,
`timedatectl`). En WSL2, si el reloj se desfasa después de suspender el equipo, se corrige con
`sudo hwclock -s` o reiniciando WSL (`wsl --shutdown`).

**¿Y el horario de verano?**
Colombia no lo tiene, pero como usamos la base IANA (`ZoneInfo`), si la zona fuera otra con
horario de verano la conversión sería correcta sin cambiar código.

**¿Cómo evitan que dos personas tomen la misma hora?**
Índice único parcial en PostgreSQL sobre `inicio` para citas activas: la segunda inserción falla y
se responde 409. Funciona aunque haya varias réplicas de agenda.

**¿Cómo cambiarían la zona horaria o el horario?**
La zona es la constante `ZONA` en `agenda/dominio.py` y el horario `HORAS_POR_DIA` en
`agenda/disponibilidad.py`. Mejora: leerlos de variables de entorno.

**¿Cómo funciona el recordatorio a 48 h?**
Al generarse una cotización, notificaciones guarda en un ZSET de Redis el lead con el instante de
vencimiento (timestamp Unix). Cada 30 s revisa los vencidos; agendar una cita lo cancela. Máximo
2 recordatorios.

**¿El PDF de la cotización está en hora de Colombia?**
Sí. Los avisos y el PDF convierten la fecha a hora de Colombia con `notificaciones/fechas.py`
(«30 de noviembre de 2026, 5:48 p. m. (hora de Colombia)»). Si la imagen no trae la base de zonas,
usa UTC−5 fijo, que es correcto porque Colombia no tiene horario de verano.

### Fallos, escalado y despliegue (responde Integrante C)

**¿Cuántas instancias de notificaciones pueden trabajar a la vez?**
Tantas como particiones: 3. Una cuarta queda ociosa como respaldo.

**¿Por qué no escalan el cotizador igual?**
Se puede porque no guarda estado, pero hoy publica un puerto fijo al host y gRPC usa conexiones
largas: hace falta balanceo del lado del cliente o un proxy L7 como Envoy.

**¿Qué es lo que impide escalar el gateway?**
Las sesiones del chat están en memoria. Moviéndolas a Redis se pueden poner varias réplicas detrás
de un balanceador.

**¿Cuál es el punto único de falla?**
En local: un solo broker Kafka, un solo PostgreSQL y un solo Redis. En producción se replican
(Kafka 3 brokers, PostgreSQL con réplica, Redis Sentinel o gestionado).

**¿Cómo llevarían esto a la nube?**
Las imágenes son las mismas. Opción simple: una VM Linux con Docker Compose. Opción escalable:
Kubernetes con un `Deployment` por servicio, `HorizontalPodAutoscaler`, y Kafka/PostgreSQL
gestionados. La configuración ya va por variables de entorno.

**¿Cómo saben que un servicio está sano?**
Cada contenedor tiene `healthcheck` (sonda gRPC o HTTP `/health`); el panel muestra verde/rojo y el
lag de Kafka.

**¿Qué pasa con los datos si reinician los contenedores?**
PostgreSQL usa un volumen (`postgres`), así que `make down` conserva los datos. La sesión de
WhatsApp también tiene volumen propio.

**¿Cómo prueban todo esto?**
Pruebas unitarias por servicio (incluida una por regla del motor), pruebas de gRPC extremo a
extremo, pruebas de integración con PostgreSQL y Kafka reales, y CI en GitHub Actions.

### Preguntas cruzadas (cualquiera)

**¿El LLM puede inventar un precio?**
No. Solo llama herramientas; el precio sale del motor de reglas, que es determinista, probado y
explica cada regla aplicada. Sin clave del LLM, el chat funciona en modo guiado.

**¿Qué es el encadenamiento hacia adelante aquí?**
Las reglas producen hechos nuevos (p. ej. P20 deduce «complejidad alta») que activan otras reglas
(P21, P22) en el siguiente ciclo, hasta que ninguna regla nueva se activa.

**¿Qué harían diferente con más tiempo?**
Kafka con 3 brokers y outbox, mTLS entre servicios, sesiones del gateway en Redis, zona y horario
de la agenda configurables, y WhatsApp Cloud API oficial en lugar de Baileys.

---

## Consejos para la exposición

- Cada integrante abre con una frase de qué va a mostrar y cierra con la transición al siguiente.
- La demo la maneja el integrante A; quien expone narra y le da la señal de qué mostrar.
- Si algo falla en vivo, decirlo con calma: «esto es justamente un fallo parcial; miren el
  panel» y seguir con el plan B o el video.
- No leer la guía: llevar la tabla de reparto y las frases clave.
- Ensayar una vez completo con cronómetro: 20 minutos máximo.
