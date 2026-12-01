# Guía personal · Parte 1 (problema, arquitectura y tecnologías)

Para el **integrante B**. Diapositivas **1 a 5** de la presentación (unos 4 minutos y medio). Cada
concepto está explicado **desde cero**, con **para qué sirve en AgenteCreaThor** y **por qué se
decidió así**. El guion literal de cada diapositiva está en sus notas del orador.

Cómo usarla: lee primero la **chuleta** del final, luego los conceptos, y ensaya con cronómetro.
El integrante A maneja la demo; tú le das la señal de qué mostrar.

## Guion resumido

| Diapositiva | Qué dices (idea central) | Señal a A | Tiempo |
| --- | --- | --- | --- |
| 1 · Portada | Quiénes somos, qué es AgenteCreaThor, quién expone qué | Tener abiertos sitio, panel y Kafka UI | 30 s |
| 2 · Problema | Un independiente pierde ventas; el asistente atiende 24/7, cotiza con reglas y escala al humano. Regla: si un servicio se cae, el cliente igual recibe respuesta | — | 40 s |
| 3 · Arquitectura | Gateway + 5 microservicios + Kafka; flechas sólidas = espera respuesta, atenuadas = evento | `docker compose ps` y panel en verde | 1 min 15 s |
| 4 · Tecnologías | Cada tecnología resuelve un problema concreto | — | 1 min 15 s |
| 5 · Ubuntu/WSL2 | Producción es Linux; Docker usa WSL2; scripts bash; disco más rápido | — | 45 s |

Cierre: «Ahora Inge les explica cómo se comunican los servicios.»

## Conceptos, desde cero

### 1. Sistema distribuido
- **Qué es:** varios programas en distintos procesos o máquinas que cooperan por red y se ven como
  un solo sistema. Pueden fallar por separado.
- **En el sistema:** 13 contenedores (5 microservicios, gateway, consumidor del CRM, operador del panel, Kafka,
  PostgreSQL, Redis, Kafka UI y el inicializador de Kafka) definidos en `docker-compose.yml`.
- **Por qué importa:** como cada pieza puede fallar sola, el diseño asume fallos parciales (de ahí
  deadlines, reintentos, caché y Kafka).

### 2. Microservicios
- **Qué es:** dividir la aplicación en servicios pequeños, cada uno con **una responsabilidad**, su
  propio despliegue y sus propios datos.
- **En el sistema:**

| Servicio | Responsabilidad |
| --- | --- |
| `catalogo` | Servicios ofrecidos, precio base y semanas estimadas |
| `cotizador` | Sistema experto que calcula el precio |
| `crm` | Clientes (leads), embudo de ventas y calificación por reglas |
| `agenda` | Disponibilidad y citas |
| `notificaciones` | Avisos al ingeniero por Telegram, PDF de la cotización y seguimiento a 48 h |
| `gateway` | Puerta de entrada: sitio, chat, panel y servidor MCP |

- **Por qué y no un monolito:** fallan y escalan por separado (notificaciones escala sin tocar el
  cotizador). El costo es más complejidad de red. Para un equipo pequeño un monolito modular sería
  válido; lo elegimos porque el requisito es que una caída no tumbe el chat
  ([ADR 0001](adr/0001-microservicios-y-arquitectura-hexagonal.md)).

### 3. Gateway (API gateway)
- **Qué es:** el único punto de entrada desde afuera; traduce las peticiones del cliente a llamadas
  internas.
- **En el sistema:** `services/gateway`: sirve la web y el chat (puerto 8080), el panel de estado y
  el servidor MCP. Llama al catálogo y al cotizador por gRPC y al CRM y la agenda por REST.
- **Por qué:** los clientes (navegador, WhatsApp) no conocen la red interna; si cambia un servicio
  interno, el cliente no se entera.

### 4. Arquitectura hexagonal (puertos y adaptadores)
- **Qué es:** el **dominio** (reglas de negocio) no conoce la base de datos ni la red. Se comunica
  por **puertos** (interfaces) que implementan **adaptadores**.
- **En el sistema:** cada servicio tiene `dominio.py`, `puertos.py`, `casos_uso.py` y
  `adaptadores/` (gRPC, REST, Kafka, PostgreSQL, Redis, y uno **en memoria** para las pruebas).
- **Por qué:** pruebas rápidas sin infraestructura y poder cambiar PostgreSQL o Kafka sin tocar las
  reglas de negocio.

### 5. Síncrono vs asíncrono (la regla del proyecto)
- Síncrono = llamo y espero (gRPC/REST). Asíncrono = publico un evento y sigo (Kafka).
- Regla: *si necesito la respuesta para seguir, gRPC; si solo aviso que algo pasó, Kafka*
  ([ADR 0002](adr/0002-grpc-interno-rest-externo.md)). Inge lo profundiza en la parte 2.

### 6. Base de datos por servicio (con esquemas)
- **Qué es:** cada microservicio es dueño de sus datos; nadie lee las tablas de otro.
- **En el sistema:** un solo PostgreSQL, pero **un esquema y un usuario por servicio**
  (`docker/postgres/01-esquemas.sql`).
- **Por qué uno solo:** ahorrar RAM en portátiles de 8 GB. Separarlo en bases distintas es cambiar
  una URL ([ADR 0005](adr/0005-postgres-con-esquemas.md)).

### 7. Las tecnologías y por qué

| Tecnología | Qué es | Para qué en el sistema | Por qué |
| --- | --- | --- | --- |
| **Python 3.12** | Lenguaje | Todos los servicios y el motor de inferencia | Mismo lenguaje para compartir el motor; tipado estricto con mypy; el cuello de botella es la red, no la CPU |
| **gRPC** | Framework de llamadas remotas sobre HTTP/2 con Protocol Buffers | Gateway ↔ catálogo/cotizador, cotizador ↔ catálogo | Contrato tipado, deadlines, streaming |
| **Kafka (KRaft)** | Registro de eventos distribuido; KRaft = sin ZooKeeper | Eventos `cotizacion.generada`, `cita.agendada`… | Durable, orden por cliente, varios grupos leen lo mismo. RabbitMQ borra al consumir |
| **FastAPI** | Framework web de Python | APIs REST del CRM, agenda y gateway | Validación automática con Pydantic y documentación OpenAPI |
| **PostgreSQL 16** | Base de datos relacional | Leads, cotizaciones, citas, catálogo | Transacciones, `TIMESTAMPTZ`, índice único que evita dobles reservas |
| **Redis 7** | Almacén clave-valor en memoria | Caché del catálogo, idempotencia, recordatorios de 48 h | Rápido y compartido entre réplicas |
| **Docker + Compose** | Contenedores y su orquestación local | Todo el sistema con `make up` | Mismo resultado en cualquier máquina; Kubernetes sería excesivo para 8 GB |
| **uv** | Gestor de paquetes de Python | `uv.lock` con versiones exactas | Builds reproducibles ([ADR 0006](adr/0006-monorepo-uv-y-ci.md)) |

### 8. Contenedor
- **Qué es:** un proceso aislado con su propio sistema de archivos y dependencias, que comparte el
  kernel del equipo anfitrión. No es una máquina virtual: arranca en segundos y usa poca memoria.
- **En el sistema:** una sola imagen Python multietapa (`docker/python.Dockerfile`) parametrizada
  por servicio, que corre con un usuario sin privilegios.

### 9. Ubuntu y WSL2
- **WSL2:** Windows Subsystem for Linux 2, una máquina virtual ligera con un kernel Linux real dentro
  de Windows.
- **Por qué Ubuntu/WSL2:**
  1. Los contenedores son Linux y producción sería Linux: desarrollamos igual que en producción.
  2. Docker Desktop en Windows ya corre sobre WSL2.
  3. Los scripts (`make`, `chaos/*.sh`) son bash; desde Windows fallan por los saltos de línea
     CRLF (`bad interpreter: /bin/bash^M`).
  4. Los archivos en `~/proyectos` (disco de Linux) son mucho más rápidos para Docker que `C:\`.
  5. Ubuntu es la distribución más usada en servidores y con más documentación.

### 10. El motor de reglas (por si preguntan en tu parte)
- Sistema experto propio con encadenamiento hacia adelante sobre `reglas_precio.yaml`. No usamos la
  librería `experta` porque no funciona en Python 3.10+
  ([ADR 0004](adr/0004-motor-de-reglas-propio.md)). El LLM solo conversa; el precio lo calcula el
  motor.

## Preguntas probables

| Pregunta | Respuesta corta |
| --- | --- |
| ¿Por qué microservicios y no un monolito? | Fallan y escalan por separado; el requisito era que una caída no tumbe el chat. Costo: más complejidad de red, que mitigamos con contratos y deadlines. |
| ¿Qué es la arquitectura hexagonal? | El dominio no conoce la infraestructura; se conecta por interfaces. Probamos con adaptadores en memoria. |
| ¿Por qué un solo PostgreSQL? | Ahorro de RAM; cada servicio tiene su esquema y usuario. Separarlo es cambiar una URL. |
| ¿Por qué Python si es lento? | El tiempo se va en red y base de datos, no en CPU. |
| ¿Por qué Docker Compose y no Kubernetes? | Compose basta para un equipo y un portátil; las mismas imágenes van a Kubernetes después. |
| ¿Por qué Ubuntu/WSL2? | Producción es Linux, Docker ya usa WSL2, scripts bash, disco más rápido. |
| ¿Qué es KRaft? | Kafka gestionando su coordinación con Raft, sin ZooKeeper. |
| ¿Cuántos contenedores son? | 12 con `make up` (13 con el canal WhatsApp opcional). |
| ¿Qué es el servidor MCP? | Una interfaz para que un agente LLM externo (Hermes) use las mismas herramientas del gateway. |

## Chuleta

- Problema: independiente pierde ventas por no responder. Solución: asistente 24/7 que cotiza con
  reglas y escala al humano.
- Regla de diseño: **ninguna caída deja al cliente sin respuesta**.
- 5 microservicios + gateway; hexagonal; un esquema de PostgreSQL por servicio.
- Sólido = espera respuesta (gRPC/REST). Atenuado = evento (Kafka).
- Python (motor compartido, mypy), gRPC (contrato, deadline), Kafka (durable, orden, grupos),
  FastAPI (validación), PostgreSQL (transacciones, TIMESTAMPTZ), Redis (caché, idempotencia),
  Compose (un comando).
- Ubuntu/WSL2: producción Linux, Docker usa WSL2, bash, disco rápido.
