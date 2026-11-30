# Propuesta: Agente vendedor con Hermes + Plataforma de 5 microservicios

Nov 29, 2026 · @Ing. Yadir

## Resumen ejecutivo

Se propone **VendeBot Yadir** (nombre de trabajo): un agente comercial construido con Hermes Agent que atiende por WhatsApp y por una página web, califica prospectos, cotiza con reglas deterministas, agenda reuniones y avisa al ingeniero cuando hay un cliente listo para cerrar. Detrás del agente corren **5 microservicios** comunicados con **gRPC** (síncrono, interno) y **Kafka** (eventos asíncronos), todo levantado en local con Docker Compose.

Un solo proyecto cubre tres objetivos:

- **Sistemas Expertos:** el agente sigue la arquitectura clásica de un sistema experto (base de conocimiento, motor de inferencia, módulo de explicación, interfaz), con el LLM como interfaz conversacional y un motor de reglas que decide precios y calificación de leads.
- **Sistemas Distribuidos:** el agente consume 5 microservicios; el taller de gRPC, Kafka y mini-arquitectura queda implementado dentro del sistema real, no como ejercicio suelto.
- **Uso propio:** al terminar el semestre queda un vendedor 24/7 de los servicios propios (HotelOS, app de tiqueteras QR, landing pages con IA, apps Android y desarrollo a medida), listo para pasar a producción.

La sustentación incluye una demo de caos guiada: se apagan microservicios en vivo y se muestra cómo el sistema degrada con elegancia en vez de romperse.

## Problema y propuesta de valor

Un desarrollador independiente pierde ventas porque no puede responder a tiempo: los mensajes llegan mientras está en clase, en la oficina o sin señal, y un prospecto que espera más de unas horas suele irse con otro. Además, repetir explicaciones de precios y alcances consume tiempo que debería ir a programar.

**Propuesta de valor:** un asistente que responde al instante, explica los servicios con el tono del ingeniero, nunca inventa un precio (lo calcula un motor de reglas auditable) y solo involucra al humano cuando el cliente está calificado.

| Actor | Qué gana |
| --- | --- |
| Cliente potencial (hotel, restaurante, emprendedor) | Respuesta inmediata, cotización orientativa con desglose y cita agendada sin esperar |
| Ing. Yadir | Leads filtrados y priorizados, resumen de cada conversación, aviso solo cuando vale la pena |
| Evaluadores | Un caso real y demostrable de agente + microservicios, no un CRUD académico |

**Fuera de alcance (v1):** pagos en línea, firma de contratos y despliegue en la nube. El agente nunca cierra un contrato ni confirma un precio final: eso lo hace el humano.

## Arquitectura general

&#91;embedded content: arquitectura · 2 canales, agente, gateway MCP, 5 microservicios, Kafka\]

Las líneas continuas son llamadas en las que quien pregunta espera la respuesta (el agente necesita la cotización para contestar); las punteadas son eventos que se publican y se procesan después. Por eso apagar ms-notificaciones no afecta al cliente, mientras que apagar ms-catalogo exige un plan B (caché + circuit breaker).

## Los 5 microservicios

Cada servicio tiene una sola responsabilidad de negocio, su propio esquema de datos y se puede apagar sin tumbar a los demás. El agente los consume como herramientas a través de un gateway MCP (no cuenta como microservicio de negocio; es el adaptador entre Hermes y el sistema).

| # | Servicio | Responsabilidad | Expone | Publica en Kafka | Consume de Kafka | Datos |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **ms-catalogo** | Servicios ofrecidos: HotelOS, tiqueteras QR, landing pages, apps Android, desarrollo a medida. Rangos de precio, tiempos, casos de éxito | **gRPC**: `ObtenerServicio` (unary) y `ListarServicios` (server-streaming) | — | — | PostgreSQL (esquema `catalogo`) |
| 2 | **ms-cotizador** | Motor de reglas (sistema experto): calcula precio orientativo, desglose y explicación de cada regla aplicada | gRPC `Cotizar` (unary) | `cotizacion.generada` | — | PostgreSQL (`cotizaciones`) + caché Redis del catálogo |
| 3 | **ms-crm** | Leads, etapa del embudo, puntaje de calificación, historial resumido por cliente | REST (FastAPI) | `lead.creado`, `lead.calificado` | `cotizacion.generada`, `cita.agendada` | PostgreSQL (`crm`) |
| 4 | **ms-agenda** | Disponibilidad del ingeniero y reserva de reuniones (videollamada o presencial en Villagarzón/Mocoa) | REST | `cita.agendada`, `cita.cancelada` | — | PostgreSQL (`agenda`) |
| 5 | **ms-notificaciones** | Avisa al ingeniero (Telegram o correo), genera el PDF de la cotización y programa el seguimiento a 48 h | Solo consumidor (+ `/health`) | `notificacion.enviada` | `lead.calificado`, `cotizacion.generada`, `cita.agendada` | Ninguna propia (idempotencia en Redis) |

**Por qué esta partición:** catálogo y cotizador están separados para que las reglas de precio cambien sin tocar los datos de productos, y para tener una llamada gRPC interna real (cotizador → catálogo). Notificaciones es un consumidor puro, ideal para demostrar *consumer groups* y que un servicio caído no pierde eventos.

**Componentes de apoyo (no cuentan entre los 5):** `mcp-herramientas` (gateway MCP en Python), `web` (landing + widget de chat), Kafka en modo KRaft, Kafka UI, PostgreSQL, Redis y un `panel-estado` que muestra la salud de cada servicio.

## El agente con Hermes

[Hermes Agent](https://hermes-agent.nousresearch.com/docs) es el agente open source (licencia MIT) de Nous Research: trae memoria persistente, sistema de skills, soporte MCP, tareas programadas y un gateway de mensajería que incluye WhatsApp. Eso permite que el proyecto se concentre en la lógica de ventas y no en reinventar la infraestructura del agente.

### Hermes visto como sistema experto

| Componente clásico | Implementación en el proyecto |
| --- | --- |
| Base de conocimiento | ms-catalogo (hechos: servicios, precios base, tiempos) + `SOUL.md` y archivos de contexto (FAQ, políticas, tono) |
| Motor de inferencia | ms-cotizador: reglas `SI…ENTONCES` con encadenamiento hacia adelante (p. ej. librería `experta` o motor propio en Python) para precio y puntaje del lead |
| Módulo de explicación | Cada cotización devuelve la lista de reglas que se dispararon («R07: +20 % por integración con pasarela de pagos»); el agente la traduce a lenguaje natural |
| Adquisición de conocimiento | Archivo `reglas.yaml` editable por el ingeniero, sin tocar código; Hermes genera skills a partir de conversaciones exitosas |
| Interfaz de usuario | LLM conversacional por WhatsApp y web |

**Decisión clave (para defender en la sustentación):** el LLM conversa, el motor de reglas decide. Un LLM puede alucinar un precio; una regla no. Esto da trazabilidad, permite pruebas unitarias del razonamiento y sigue funcionando aunque el LLM falle.

### Canales

- **WhatsApp:** gateway nativo de Hermes. Para la demo local se usa el puente Baileys (vinculación por QR) con un **número secundario**, porque es una integración no oficial y Meta puede bloquear el número. Para producción se migra a WhatsApp Cloud API, que Hermes también soporta.
- **Página web:** landing de servicios con un widget de chat que habla con el *API server* de Hermes (compatible con el formato de OpenAI) a través de un pequeño backend que oculta la llave.

### Herramientas que el agente puede usar (vía MCP)

Hermes registra servidores MCP en `config.yaml` y permite filtrar herramientas con listas `include`/`exclude`. El gateway `mcp-herramientas` expone solo estas:

| Herramienta | Llama a | Protocolo |
| --- | --- | --- |
| `buscar_servicios(necesidad)` | ms-catalogo `ListarServicios` | gRPC streaming |
| `detalle_servicio(id)` | ms-catalogo `ObtenerServicio` | gRPC unary |
| `cotizar(servicio_id, requisitos)` | ms-cotizador `Cotizar` | gRPC unary |
| `registrar_lead(datos)` / `actualizar_lead(...)` | ms-crm | REST |
| `ver_disponibilidad(rango)` / `agendar(slot, lead_id)` | ms-agenda | REST |
| `escalar_a_humano(lead_id, motivo)` | publica `lead.calificado` con prioridad alta | Kafka |

### Flujo de venta (skills de Hermes)

1. **Saludo y consentimiento:** se presenta como asistente de Ing. Yadir (nunca finge ser humano) y pide autorización para tratar datos personales (Ley 1581 de 2012).
2. **Descubrimiento:** tipo de negocio, problema, presupuesto aproximado, urgencia y quién decide.
3. **Recomendación:** `buscar_servicios` y explicación del servicio que encaja, con casos de uso.
4. **Cotización:** `cotizar` y explicación del desglose; se aclara que es orientativa.
5. **Cierre suave:** `agendar` reunión con el ingeniero; si el puntaje supera el umbral, `escalar_a_humano`.
6. **Seguimiento:** tarea programada (cron de Hermes) que retoma leads sin respuesta a las 48 h, máximo dos veces.

### Límites del agente (guardrails)

- No confirma precios finales, descuentos ni fechas de entrega: solo rangos del motor de reglas.
- No promete funcionalidades que no estén en el catálogo; si no sabe, escala.
- Si el cliente pide hablar con una persona o muestra molestia, escala de inmediato.
- En la demo, la lista de usuarios permitidos del gateway limita quién puede escribirle al agente.

## gRPC: catálogo y cotizador (Parte 1 del taller)

ms-catalogo cumple exactamente lo que pide el taller: un servicio con un método unary y uno server-streaming. Sus clientes reales son ms-cotizador y el gateway MCP, y además se entrega un cliente de consola para la evidencia.

```protobuf
// proto/catalogo.proto
syntax = "proto3";
package catalogo.v1;

service CatalogoService {
  // Unary: detalle de un servicio
  rpc ObtenerServicio (ObtenerServicioRequest) returns (Servicio);
  // Server-streaming: envía los servicios que encajan, uno a uno
  rpc ListarServicios (ListarServiciosRequest) returns (stream Servicio);
}

message ObtenerServicioRequest { string id = 1; }

message ListarServiciosRequest {
  string categoria = 1;        // "software", "apps", "web"
  string palabra_clave = 2;    // "hotel", "restaurante"...
  int32  presupuesto_max = 3;  // COP, 0 = sin límite
}

message Servicio {
  string id = 1;
  string nombre = 2;
  string descripcion = 3;
  int64  precio_base_cop = 4;
  int32  semanas_estimadas = 5;
  repeated string casos_de_uso = 6;
}
```

```protobuf
// proto/cotizador.proto
service CotizadorService {
  rpc Cotizar (CotizarRequest) returns (Cotizacion);
}
message CotizarRequest {
  string servicio_id = 1;
  string lead_id = 2;
  map<string, string> requisitos = 3;  // {"usuarios":"50","pagos":"si"}
}
message Cotizacion {
  string id = 1;
  int64  precio_min_cop = 2;
  int64  precio_max_cop = 3;
  repeated string reglas_aplicadas = 4;  // módulo de explicación
  bool   catalogo_en_cache = 5;          // true si se usó el respaldo
}
```

**Pasos del taller y dónde quedan:**

1. Instalar `grpcio` y `grpcio-tools` (Python); `protoc` va incluido en `grpcio-tools`.
2. `.proto` con unary + server-streaming: `proto/catalogo.proto`.
3. Stubs: `make proto` ejecuta `python -m grpc_tools.protoc -I proto --python_out=gen --grpc_python_out=gen proto/*.proto`.
4. Servidor: `services/catalogo/server.py`, con lectura desde PostgreSQL.
5. Cliente: `tools/cliente_catalogo.py` consume ambos métodos; ms-cotizador es el cliente de producción.
6. Evidencia: logs con `correlation_id` y capturas en `docs/evidencias/grpc/`.

**Buenas prácticas que suman puntos:** *deadline* de 2 s en cada llamada, protocolo estándar de salud de gRPC (`grpc.health.v1`) para los healthchecks de Docker, `correlation_id` viajando en la metadata, y `grpcurl` para probar sin escribir código.

## Kafka: eventos de venta (Parte 2 del taller)

Un broker Kafka en modo KRaft (sin ZooKeeper) en Docker Compose. Los eventos usan `lead_id` como clave, así todos los eventos de un mismo cliente caen en la misma partición y se procesan en orden.

| Topic | Particiones | Productores | Grupos consumidores |
| --- | --- | --- | --- |
| `ventas.eventos` | 3 | ms-crm, ms-cotizador, ms-agenda, gateway MCP | `grupo-notificaciones` (2 instancias), `grupo-crm` (1) |
| `ventas.eventos.dlq` | 1 | ms-notificaciones (mensajes que fallan 3 veces) | Revisión manual en Kafka UI |

**Formato del evento** (JSON, con versión para evolucionar el esquema):

```json
{
  "evento_id": "6f1c…",
  "tipo": "cotizacion.generada",
  "version": 1,
  "lead_id": "L-0042",
  "ocurrido_en": "2026-12-03T15:20:11-05:00",
  "correlation_id": "wa-8812",
  "datos": { "servicio": "hotelos", "precio_min_cop": 3500000, "precio_max_cop": 5200000 }
}
```

**Pasos del taller y dónde quedan:**

1. Clúster de un broker: servicio `kafka` en `docker-compose.yml`.
2. Topic con al menos 2 particiones: `kafka-init` crea `ventas.eventos` con 3.
3. Producer: los servicios reales, más `tools/simulador_eventos.py` que publica ráfagas de «pedido/lead creado» para la demo.
4. Consumer: ms-notificaciones.
5. Dos consumers del mismo grupo: `docker compose up --scale notificaciones=2`; los logs y Kafka UI muestran que una instancia toma 2 particiones y la otra 1, y el rebalanceo al apagar una.

**Garantías:** entrega *al menos una vez* (commit manual del offset después de procesar) + consumidores idempotentes (el `evento_id` se guarda en Redis y un duplicado se ignora). Así un reinicio nunca envía dos veces la misma notificación.

## Tolerancia a fallos y demo de caída en vivo

La regla de diseño: **ninguna caída de un microservicio deja al cliente sin respuesta.** Cada dependencia tiene un plan B definido y visible.

### Mecanismos implementados

- **Timeouts/deadlines** en toda llamada gRPC y REST (2 s).
- **Reintentos con backoff exponencial** (3 intentos) solo en operaciones idempotentes, con librería `tenacity`.
- **Circuit breaker** (`pybreaker`) en cotizador → catálogo: tras 3 fallos se abre 30 s y deja de insistir.
- **Fallback con caché:** el cotizador guarda en Redis la última copia del catálogo y cotiza con ella marcando `catalogo_en_cache = true`.
- **Kafka como amortiguador:** si un consumidor está caído, los eventos esperan en el topic y se procesan al volver.
- **Errores estructurados para el agente:** el gateway MCP devuelve `{"disponible": false, "alternativa": "..."}` y la skill de Hermes sabe qué decir en cada caso.
- **Healthchecks** en Docker Compose y un `panel-estado` (verde/rojo por servicio) proyectado durante la demo.

### Escenarios para la sustentación

| # | Qué se apaga | Qué ve el cliente en WhatsApp | Qué se muestra técnicamente |
| --- | --- | --- | --- |
| 1 | ms-catalogo | Recibe igual su cotización, con la nota «valores de referencia, Yadir te confirma» | Circuit breaker abierto en logs, `catalogo_en_cache=true`, panel en rojo |
| 2 | ms-notificaciones (las 2 instancias) | Nada cambia | *Consumer lag* creciendo en Kafka UI; al reiniciar procesa el atraso sin perder ni duplicar avisos |
| 3 | Una de las 2 instancias de notificaciones | Nada cambia | Rebalanceo: la instancia viva pasa de 1–2 a 3 particiones |
| 4 | ms-agenda | «Ahora no puedo ver la agenda; dame tu horario preferido y Yadir te escribe hoy» | El lead queda en ms-crm con etapa `cita_pendiente` y se emite `lead.calificado` |
| 5 | ms-crm | La conversación sigue; los datos se reintentan | Reintentos con backoff en logs; al volver, el lead se registra (idempotencia por `lead_id`) |
| 6 | Internet / LLM | Respuesta corta de menú basada en reglas (FAQ y precios base) | Modo degradado sin LLM: el motor de reglas sigue respondiendo |

### Guion de la demo (6–8 minutos)

1. Mostrar el panel todo en verde y Kafka UI con el topic y sus 3 particiones.
2. Desde un celular, un «dueño de hotel» escribe al WhatsApp; el agente califica, cotiza y agenda. Mostrar el aviso que llega al ingeniero.
3. `./chaos/caer.sh catalogo` → repetir una cotización → respuesta con caché. Explicar el circuit breaker.
4. `./chaos/caer.sh notificaciones` → generar 20 eventos con el simulador → mostrar el lag → levantar → el lag baja a cero.
5. Con 2 instancias, apagar una y mostrar el rebalanceo en los logs.
6. `./chaos/restaurar.sh` y cerrar con la pregunta: «¿qué pasaría si esto fuera síncrono?» (enlace a la justificación).

**Plan B de la demo:** un video grabado de cada escenario, por si falla la red del salón o WhatsApp desvincula la sesión. El escenario 6 también sirve como respaldo en vivo.

## Stack, repositorio y entorno local

**Un solo lenguaje (Python 3.12)** para todos los servicios: menos contexto que cambiar, y Hermes también está escrito en Python.

| Capa | Tecnología |
| --- | --- |
| Agente | Hermes Agent + gateway WhatsApp (Baileys) + API server para la web |
| Modelo | OpenRouter con un modelo económico; opción de endpoint local (Ollama) si el equipo lo soporta |
| Servicios | FastAPI (REST), `grpcio` (gRPC), `confluent-kafka` (Kafka), SQLAlchemy |
| Reglas | `experta` o motor propio sobre `reglas.yaml` |
| Infra local | Docker Compose, Kafka 3.x KRaft, Kafka UI, PostgreSQL 16, Redis 7 |
| Pruebas | `pytest`, `testcontainers` para integración, `grpcurl` |
| Web | Landing estática + widget de chat en JavaScript |

### Estructura del repositorio

```text
vendebot/
├── docker-compose.yml        # todo el sistema con un comando
├── Makefile                  # make up, make proto, make test, make demo
├── proto/                    # catalogo.proto, cotizador.proto
├── services/
│   ├── catalogo/             # gRPC server
│   ├── cotizador/            # gRPC server + motor de reglas + producer
│   ├── crm/                  # REST + producer/consumer
│   ├── agenda/               # REST + producer
│   └── notificaciones/       # consumer (escalable a 2 instancias)
├── gateway/mcp-herramientas/ # servidor MCP que Hermes consume
├── hermes/                   # SOUL.md, skills/, config.example.yaml
├── web/                      # landing + widget de chat
├── chaos/                    # caer.sh, restaurar.sh
├── tools/                    # cliente_catalogo.py, simulador_eventos.py
├── tests/
└── docs/                     # arquitectura, ADRs, evidencias/, manual
```

### Fragmento de `docker-compose.yml`

```yaml
services:
  kafka:
    image: apache/kafka:3.8.0          # KRaft, un broker
    ports: ["9092:9092"]
  kafka-init:
    image: apache/kafka:3.8.0
    depends_on: [kafka]
    command: >
      /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:9092
      --create --if-not-exists --topic ventas.eventos --partitions 3 --replication-factor 1
  catalogo:
    build: ./services/catalogo
    healthcheck:
      test: ["CMD", "grpc_health_probe", "-addr=:50051"]
      interval: 5s
  cotizador:
    build: ./services/cotizador
    environment:
      CATALOGO_ADDR: catalogo:50051
      KAFKA_BOOTSTRAP: kafka:9092
  notificaciones:
    build: ./services/notificaciones
    environment:
      KAFKA_GROUP_ID: grupo-notificaciones
  # crm, agenda, postgres, redis, kafka-ui, mcp-herramientas, web, panel-estado...
```

### Hermes conectado al gateway MCP (`~/.hermes/config.yaml`)

```yaml
mcp_servers:
  ventas:
    url: "http://localhost:8080/mcp"
    tools:
      include: [buscar_servicios, detalle_servicio, cotizar,
                registrar_lead, actualizar_lead, ver_disponibilidad,
                agendar, escalar_a_humano]
```

### Consideraciones de conectividad y equipo

- **Datos móviles limitados:** descargar todas las imágenes Docker y dependencias una sola vez con buena conexión (universidad u oficina) con `make pull`. Después todo corre sin internet, excepto el LLM y WhatsApp.
- **Consumo del LLM:** cada mensaje del cliente gasta tokens; usar un modelo económico y respuestas cortas en `SOUL.md`. El modo degradado (escenario 6) cubre caídas de red.
- **RAM:** Kafka, PostgreSQL, Redis y 6 contenedores Python caben en unos 4–6 GB; se recomienda un equipo con 8 GB o más, preferiblemente Linux o Windows con WSL2.
- **Si el trabajo es en grupo**: todo se versiona en Git y `make up` deja el entorno idéntico en cualquier máquina.

## Cómo responde a los criterios de evaluación

Cada criterio de la rúbrica tiene una evidencia concreta que se puede señalar durante la sustentación.

### 1. Desarrollo y calidad de la aplicación

| Métrica | Evidencia en el proyecto |
| --- | --- |
| Cumplimiento funcional y alcance | Flujo completo de venta (saludo → cotización → cita → aviso) funcionando en WhatsApp y web; alcance v1 escrito y cerrado; errores manejados con fallbacks |
| Calidad de código y arquitectura | Microservicios con responsabilidad única, contratos `.proto` versionados, arquitectura hexagonal ligera por servicio (dominio / adaptadores), ADRs en `docs/` |
| Pruebas y confiabilidad | Pruebas unitarias del motor de reglas (cada regla con su caso), pruebas de integración gRPC y Kafka con `testcontainers`, scripts de caos reproducibles |
| Experiencia de usuario y diseño | Conversación guiada con botones/opciones cortas, landing clara de servicios, panel de estado legible para el evaluador |
| Gestión técnica y documentación | Git con *conventional commits*, `make up` levanta todo, README con arquitectura, diagrama y guía de demo |

### 2. Sustentación y defensa

| Métrica | Cómo se prepara |
| --- | --- |
| Claridad y estructura expositiva | Hilo: problema real (ventas perdidas) → propuesta → arquitectura → demo → fallas → conclusiones. 15 minutos ensayados con cronómetro |
| Dominio técnico y toma de decisiones | Trade-offs documentados: reglas vs LLM para precios, gRPC vs REST interno, Kafka vs RabbitMQ, Baileys vs Cloud API, un PostgreSQL con esquemas vs una base por servicio |
| Calidad de la demostración en vivo | Guion de caos con 6 escenarios, panel de estado y video de respaldo |
| Respuesta a preguntas | Lista de limitaciones conocidas lista para mencionar: un solo broker (sin réplica), sesión de WhatsApp no oficial, sin autenticación entre servicios en v1; y mejoras concretas para cada una |

### Preguntas probables y respuesta corta

- **¿Por qué no dejar que el LLM calcule el precio?** Porque no es determinista ni auditable; las reglas se prueban y se explican.
- **¿Qué pasa si se cae Kafka?** Es el punto único de falla en local; en producción van 3 brokers con factor de replicación 3. Los productores reintentan y usan un *outbox* para no perder eventos.
- **¿Por qué un solo PostgreSQL?** Ahorro de recursos en local; cada servicio solo accede a su esquema, así separarlo después es trivial.
- **¿Cómo escala?** Notificaciones escala horizontalmente hasta 3 instancias (una por partición); los servicios REST/gRPC no guardan estado en memoria.

## Plan de trabajo y riesgos

El orden prioriza tener primero el entregable del taller de Sistemas Distribuidos (gRPC + Kafka), porque es lo más próximo y es la base del agente.

1. **Semana 1 — Base distribuida (entregable del taller):** Docker Compose con Kafka, PostgreSQL y Redis; ms-catalogo con gRPC unary + streaming y su cliente; producer/consumer con 2 instancias en el mismo grupo; capturas; diagrama y justificación.
2. **Semana 2 — Los otros servicios:** ms-cotizador con motor de reglas y llamada gRPC a catálogo; ms-crm y ms-agenda (REST + eventos); ms-notificaciones con idempotencia y DLQ.
3. **Semana 3 — Agente:** instalar Hermes, `SOUL.md`, gateway MCP, skills del flujo de venta, prueba por consola y luego por WhatsApp con número secundario.
4. **Semana 4 — Web y resiliencia:** landing + widget de chat; circuit breaker, caché, modo degradado sin LLM; panel de estado; scripts de caos.
5. **Semana 5 — Calidad y ensayo:** pruebas, README, ADRs, video de respaldo, dos ensayos cronometrados de la sustentación.

### Riesgos

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| WhatsApp bloquea el número (integración no oficial) | Alto en demo | Número secundario, poco volumen, widget web como canal alterno, video de respaldo |
| Sin internet o sin datos el día de la sustentación | Alto | Modo degradado por reglas, compartir datos desde otro celular, video |
| Equipo con poca RAM | Medio | Límites de memoria por contenedor, apagar Kafka UI si hace falta |
| Costo del LLM | Bajo–medio | Modelo económico, límite de gasto en OpenRouter, respuestas cortas |
| El alcance crece (pagos, panel admin) | Medio | Alcance v1 cerrado; lo demás va a «trabajo futuro» |
| Agente responde algo incorrecto a un cliente real | Medio | Lista de usuarios permitidos durante pruebas; guardrails; escalado a humano |

**Preguntas abiertas:** fechas exactas de entrega de cada materia, si los profesores aceptan un proyecto compartido entre dos asignaturas, y si el trabajo es individual o en grupo.

## Justificación técnica: ¿por qué gRPC aquí y Kafka allá? (Parte 3 del taller)

**gRPC para cotizador → catálogo y gateway → catálogo/cotizador.** Son llamadas internas en las que quien pregunta necesita la respuesta para continuar: no se puede cotizar sin el precio base, y el agente no puede contestarle al cliente sin la cotización. Esa dependencia es síncrona por naturaleza. gRPC aporta un contrato tipado (`.proto`) que falla en compilación y no en producción, mensajes binarios más pequeños que JSON sobre HTTP/2, *deadlines* nativos que se propagan entre servicios y streaming del servidor, que permite al agente empezar a mostrar servicios apenas llega el primero. REST se mantiene solo donde el consumidor podría ser externo o un navegador (crm, agenda), porque ahí la interoperabilidad pesa más que el rendimiento.

**Kafka para todo lo que «ya pasó».** Una cotización generada o una cita agendada son hechos que les interesan a varios servicios (CRM, notificaciones y, a futuro, analítica), y ninguno de ellos debe frenar la conversación con el cliente. Publicar un evento desacopla en tiempo (el consumidor puede estar caído y procesar después), en espacio (el productor no sabe quién consume) y en carga (las particiones permiten escalar consumidores en paralelo). Se eligió Kafka sobre una cola tradicional porque conserva el registro de eventos: un consumidor nuevo puede releer la historia y los offsets permiten demostrar con precisión que nada se perdió durante una caída.

**Regla resumida:** si necesito la respuesta para seguir, gRPC con deadline y fallback; si solo aviso que algo ocurrió, evento en Kafka. El costo aceptado es la consistencia eventual: el CRM puede tardar unos segundos en reflejar una cotización, lo cual no afecta al cliente.

## Fuentes

- [Documentación de Hermes Agent](https://hermes-agent.nousresearch.com/docs)
- [Hermes: gateway de mensajería](https://hermes-agent.nousresearch.com/docs/user-guide/messaging/)
- [Hermes: integración MCP](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp)
