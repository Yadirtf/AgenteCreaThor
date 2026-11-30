# Guía personal · Partes 2 y 3 (gRPC, Kafka y la hora en el agendamiento)

Esta guía es para quien expone las **partes 2 y 3** de la [guía general](guia-exposicion.md).
Explica cada concepto técnico **desde cero**, **para qué sirve en AgenteCreaThor** (con el archivo
donde está) y **por qué se decidió así**, para que puedas explicarlo con tus palabras y defenderlo
ante preguntas.

Cómo usarla:
1. Lee primero la **chuleta** del final (1 página): es lo que debes poder decir sin mirar.
2. Luego lee los conceptos de cada parte. No hace falta memorizar los archivos: sirven si el jurado
   pide «muéstrame dónde está».
3. Ensaya el **guion hablado** de cada parte con cronómetro (5 minutos cada una).

Reparto del equipo:

| Quién | Qué hace |
| --- | --- |
| Integrante A | **Demo en vivo**: maneja el equipo, habla con el agente, ejecuta comandos |
| Integrante B | Parte 1: problema, arquitectura y tecnologías |
| **Tú** | **Parte 2** (gRPC y recorrido de una cotización) y **Parte 3** (Kafka y la hora) |
| Integrante C | Parte 4: fallos, escalado y otros entornos |

Tú narras y explicas; A ejecuta. Al inicio de cada bloque dile a A qué hacer (abajo está la señal
exacta).

---

# PARTE 2 · Comunicación síncrona: gRPC y el recorrido de una cotización (5 min)

## Guion hablado (lo que dices, en orden)

**0:00 · Arranque (30 s)**
> «Cuando un servicio necesita una respuesta para poder continuar, usamos comunicación
> **síncrona**. Entre microservicios elegimos **gRPC**. Voy a explicarles qué es, por qué lo usamos
> y cómo viaja una cotización por el sistema.»

**0:30 · Qué es gRPC y los contratos (1 min)**
> «gRPC es una forma de llamar a una función que está en otro servidor como si fuera local. El
> contrato se escribe en archivos `.proto`: ahí definimos que el catálogo ofrece `ObtenerServicio`
> y `ListarServicios`, y el cotizador ofrece `Cotizar`. De ese contrato se genera el código de
> cliente y servidor, así los dos lados no pueden desalinearse.»

**1:30 · Señal a A:** «Por favor cotiza un sistema para un hotel con pagos en línea, 150 usuarios y
entrega urgente.»

**1:30 · Recorrido mientras A cotiza (2 min)**
> «Lo que está pasando por dentro:
> 1. El chat le habla al **gateway** por HTTP.
> 2. El gateway registra al cliente en el **CRM** por REST.
> 3. El gateway llama al **cotizador** por gRPC con un **deadline**: si no responde en el tiempo
>    límite, no nos quedamos colgados.
> 4. El cotizador pide los datos del servicio al **catálogo**, también por gRPC, con 2 segundos de
>    deadline, 3 reintentos y un **circuit breaker**. Guarda una copia en **Redis** por si el
>    catálogo se cae.
> 5. El **motor de reglas** calcula el precio y explica qué reglas usó. El precio nunca lo inventa
>    el LLM.
> 6. El cotizador responde y además publica un evento en Kafka para avisar al ingeniero. Eso lo
>    explico en la parte 3.»

**3:30 · Señal a A:** «Muestra la cotización con las reglas aplicadas.»
> «Aquí ven P01 por pagos, P02 por usuarios, P10 por urgencia, y P20, P21, P22 que se activaron
> por encadenamiento: P20 dedujo “complejidad alta” y eso disparó las otras.»

**4:00 · Trazabilidad (40 s)** (opcional, si hay tiempo: A ejecuta `make logs`)
> «Cada conversación lleva un **correlation_id** que viaja en todas las llamadas y eventos. En los
> logs podemos seguir la misma cotización por gateway, cotizador y catálogo.»

**4:40 · Cierre y transición (20 s)**
> «La cotización ya le llegó al cliente, pero el ingeniero todavía no se enteró. Eso ocurre de
> forma asíncrona, con Kafka.»

## Conceptos de la parte 2, desde cero

### 1. Comunicación síncrona vs asíncrona
- **Qué es:** síncrona = llamo y **espero** la respuesta (como una llamada telefónica). Asíncrona =
  dejo un mensaje y sigo con lo mío; alguien lo procesa después (como un WhatsApp).
- **En el sistema:** cotizar es síncrono (el cliente está esperando el precio). Avisar al ingeniero
  es asíncrono (el cliente no necesita esperar a que llegue el Telegram).
- **Por qué:** la regla del proyecto (ADR 0002): *«si necesito la respuesta para seguir, gRPC; si
  solo aviso que algo pasó, Kafka»*.

### 2. RPC y gRPC
- **Qué es:** RPC (*Remote Procedure Call*) = llamar una función de otro programa en otra máquina.
  **gRPC** es el framework de RPC creado por Google; usa **HTTP/2** para el transporte y
  **Protocol Buffers** para los datos.
- **En el sistema:** gateway → catálogo, gateway → cotizador y cotizador → catálogo.
  Clientes: `services/gateway/src/gateway/clientes/grpc_servicios.py` y
  `services/cotizador/src/cotizador/adaptadores/catalogo_grpc.py`. Servidores:
  `services/catalogo/src/catalogo/servidor.py` y `services/cotizador/src/cotizador/adaptadores/grpc_servidor.py`.
- **Por qué gRPC y no REST entre servicios:**
  - Contrato estricto y tipado (`.proto`) → errores de integración aparecen en desarrollo.
  - Mensajes binarios más pequeños y rápidos que JSON.
  - Deadlines, códigos de error estándar y streaming ya incluidos.

### 3. Protocol Buffers y el archivo `.proto`
- **Qué es:** un lenguaje para describir mensajes y servicios. Cada campo tiene un **número**
  (`string id = 1;`), que es lo que viaja en binario, no el nombre.
- **En el sistema:** `proto/contratos/v1/catalogo.proto` y `proto/contratos/v1/cotizador.proto`.
  Ejemplo: `Cotizacion` tiene `precio_min_cop`, `precio_max_cop`, `reglas_aplicadas` (la
  explicación) y `catalogo_en_cache` (si se usó el plan B).
- **Stubs:** `make proto` genera código Python (`libs/contratos/src/contratos/v1/*_pb2*.py`). El
  cliente usa un **stub** (un objeto con los métodos remotos) y el servidor implementa un
  **servicer**.
- **Versionado:** el paquete se llama `contratos.v1`. Agregar campos nuevos es compatible (los
  clientes viejos los ignoran). Un cambio incompatible iría en `v2` y ambos convivirían.

### 4. HTTP/2
- **Qué es:** versión de HTTP que permite **muchas llamadas simultáneas sobre una misma conexión
  TCP** (multiplexación) y envía cabeceras comprimidas.
- **Para qué sirve aquí:** el gateway abre un canal a cada servicio y lo reutiliza para todas las
  conversaciones; no se abre una conexión nueva por cada mensaje del chat.
- **Consecuencia (útil si preguntan por escalado):** como la conexión es larga, un balanceador
  de red simple no reparte bien; se necesita balanceo del lado del cliente o un proxy como Envoy.

### 5. Tipos de llamada: unary y server-streaming
- **Unary:** una petición, una respuesta. `ObtenerServicio` y `Cotizar`.
- **Server-streaming:** una petición, **varias respuestas** que llegan una a una por la misma
  llamada. `ListarServicios`: el catálogo envía los servicios que coinciden con la búsqueda uno por
  uno (`ClienteCatalogo.buscar` en el gateway los va recibiendo).
- **Por qué streaming ahí:** si el catálogo crece, el cliente empieza a recibir resultados sin
  esperar a que se arme una lista completa. Se puede ver con `make cliente`.
- **Los otros dos tipos** (client-streaming y bidireccional) existen, pero no hay un caso de uso
  que los necesite.

### 6. Deadline (tiempo límite)
- **Qué es:** el tiempo máximo que el cliente está dispuesto a esperar. Si se vence, gRPC corta la
  llamada con el código `DEADLINE_EXCEEDED`.
- **En el sistema:** cotizador → catálogo: **2 s** (`DEADLINE_S` en `catalogo_grpc.py`). Gateway →
  catálogo: 2 s (`timeout_s` en `gateway/config.py`). Gateway → cotizador: **6 s** (2 s × 3), porque
  el cotizador puede necesitar reintentar contra el catálogo.
- **Por qué:** sin deadline, un servicio lento deja al cliente esperando para siempre y acumula hilos
  ocupados. Es la primera defensa contra fallos en cascada.

### 7. Códigos de estado gRPC
- **Qué son:** el equivalente a los 404/500 de HTTP. Los que usamos:
  - `NOT_FOUND`: el servicio pedido no existe (no es un fallo del sistema).
  - `UNAVAILABLE`: el servidor no responde o está caído.
  - `DEADLINE_EXCEEDED`: se acabó el tiempo.
  - `INVALID_ARGUMENT`: falta `servicio_id` en la petición.
- **Para qué:** decidir qué hacer. Solo se reintenta `UNAVAILABLE` y `DEADLINE_EXCEEDED`
  (`_REINTENTABLES` en `catalogo_grpc.py`). Reintentar un `NOT_FOUND` no tiene sentido.

### 8. Reintentos con backoff exponencial
- **Qué es:** si una llamada falla por algo temporal, se vuelve a intentar esperando cada vez más
  (0,1 s, 0,2 s, …, máximo 1 s) para no saturar al servicio que se está recuperando.
- **En el sistema:** cotizador → catálogo: hasta **3 intentos** (librería `tenacity`, decorador
  `@retry` en `catalogo_grpc.py`).

### 9. Circuit breaker (interruptor)
- **Qué es:** un «fusible» entre servicios. Tres estados:
  - **Cerrado:** todo normal, las llamadas pasan.
  - **Abierto:** tras **3 fallos seguidos** deja de llamar durante **30 s** y responde de una vez
    con el plan B.
  - **Medio abierto:** pasados los 30 s deja pasar una llamada de prueba; si funciona, se cierra.
- **En el sistema:** `crear_breaker(fallos=3, reinicio_s=30)` en `catalogo_grpc.py` (librería
  `pybreaker`). Un `NOT_FOUND` **no cuenta** como fallo: el catálogo respondió bien.
- **Por qué:** si el catálogo está caído, seguir insistiendo solo hace esperar al cliente y
  sobrecarga al servicio cuando intenta volver.

### 10. Caché como plan B
- **Qué es:** una copia de datos guardada en un lugar rápido.
- **En el sistema:** cada vez que el catálogo responde, el cotizador guarda la última copia del
  servicio en **Redis** (`cotizador/adaptadores/cache.py`). Si el catálogo falla, cotiza con esa
  copia y marca `catalogo_en_cache = true`; el chat avisa que el precio puede estar desactualizado
  (`catalogo_resiliente.py`).
- **Por qué sin tiempo de expiración:** una copia vieja es mejor que no responder, y se le dice al
  cliente.

### 11. Health checking (sondas de salud)
- **Qué es:** un método estándar para preguntarle a un servicio «¿estás vivo y listo?».
- **En el sistema:** catálogo y cotizador exponen el servicio estándar `grpc.health.v1`
  (`catalogo/servidor.py`); los servicios REST exponen `/health`. Docker los usa en `healthcheck` y
  el panel los muestra en verde/rojo.

### 12. Metadata, interceptor y correlation_id
- **Metadata:** cabeceras que viajan con cada llamada gRPC (como las cabeceras HTTP).
- **Interceptor:** código que se ejecuta antes de cada llamada en el servidor, sin tocar los
  métodos de negocio.
- **correlation_id:** un identificador de 12 caracteres por conversación
  (`libs/comun/src/comun/correlacion.py`, cabecera `x-correlation-id`). Se envía en la metadata gRPC
  (`metadata_salida()`), el `InterceptorCorrelacion` lo lee en el servidor
  (`libs/comun/src/comun/grpc_util.py`), en REST lo maneja un middleware
  (`comun/http_util.py`) y en Kafka va dentro del evento.
- **Por qué:** en un sistema distribuido un error puede ocurrir en cualquier servicio; con el mismo
  id en todos los logs (JSON) se reconstruye la historia completa de una petición.

### 13. Reconexión rápida del canal
- gRPC, tras una caída, espera cada vez más para reconectar (hasta 120 s por defecto). Lo limitamos
  a **2 s** (`OPCIONES_CANAL` en `grpc_util.py`) para que el sistema se recupere apenas vuelve el
  servicio.

### 14. ¿Y por qué REST hacia CRM y agenda?
- Son operaciones tipo CRUD (crear lead, consultar disponibilidad, crear cita), sin streaming.
  **FastAPI** da validación automática y documentación. Se protegen con un **token interno**
  (`exigir_token` en `comun/http_util.py`, comparación en tiempo constante).
- Hacia afuera (navegador, WhatsApp) también es HTTP/JSON porque es lo que entienden esos clientes.

### 15. El motor de reglas (lo justo para la parte 2)
- **Qué es:** un sistema experto con **encadenamiento hacia adelante**: parte de los hechos
  (pagos = sí, usuarios = 150, urgencia = alta), aplica las reglas cuyas condiciones se cumplen, y
  los hechos nuevos pueden activar otras reglas, hasta que ninguna aplica.
- **En el sistema:** reglas en `services/cotizador/src/cotizador/conocimiento/reglas_precio.yaml`;
  motor en `libs/motor_inferencia/src/motor_inferencia/motor.py`. Cada regla se dispara una sola vez
  (refracción) y se elige por **prioridad** (`agenda.py`).
- **Ejemplo de la demo:** P01 (+20 % pagos), P02 (+15 % por 100–499 usuarios), P10 (+25 % urgente)
  → recargo 60 % → P20 deduce «complejidad alta» → P21 amplía el rango y P22 pide validación humana.
- **Por qué no lo calcula el LLM:** un LLM no es determinista ni auditable. Las reglas dan siempre el
  mismo precio para los mismos datos y explican por qué.

## Preguntas probables de la parte 2 (y cómo responder)

| Pregunta | Respuesta corta |
| --- | --- |
| ¿Qué ventaja tiene gRPC sobre REST? | Contrato tipado, binario más rápido, HTTP/2, deadlines y streaming incluidos. Lo usamos donde está el camino crítico (cotizar). |
| ¿Qué pasa si el catálogo se cae en medio de una cotización? | Deadline de 2 s → hasta 3 reintentos → si sigue fallando, el circuit breaker se abre y se cotiza con la copia en Redis, avisando al cliente. |
| ¿Qué pasa si se caen catálogo **y** Redis? | El cotizador responde `UNAVAILABLE` y el chat explica que ahora no puede calcular el precio exacto y que el ingeniero lo confirma. El cliente nunca se queda sin respuesta. |
| ¿Por qué 2 segundos de deadline? | Es tiempo de sobra para una consulta local (milisegundos) y suficientemente corto para que el chat no se sienta colgado. Es configurable. |
| ¿Qué es un stub? | El objeto cliente generado desde el `.proto`; sus métodos hacen la llamada remota. |
| ¿Cómo cambian el contrato sin romper nada? | Agregando campos con números nuevos (compatible). Si es incompatible, `contratos.v2`. |
| ¿gRPC es seguro? | Hoy usa canal sin TLS dentro de la red interna de Docker. En producción: TLS mutuo (mTLS). Está en limitaciones. |
| ¿Por qué no usan gRPC para todo? | Para CRUD simple, REST con FastAPI es más simple y el navegador lo entiende directamente. |
| ¿Cómo prueban gRPC? | `services/cotizador/tests/test_grpc_extremo_a_extremo.py` levanta servidores reales en puertos de prueba. |

---

# PARTE 3 · Kafka, eventos y la hora en el agendamiento (5 min)

## Guion hablado

**0:00 · Arranque (20 s)**
> «Ahora la parte asíncrona. Cuando algo ya ocurrió, como “se generó una cotización” o “se agendó una
> cita”, no llamamos a nadie: publicamos un **evento** en **Kafka** y los interesados lo procesan a
> su ritmo.»

**0:20 · Qué es Kafka y cómo lo usamos (1 min 30 s)** (A abre Kafka UI en `localhost:8090`)
> «Kafka es un registro de eventos durable, como un libro donde solo se escribe al final. Tenemos un
> tópico, `ventas.eventos`, dividido en **3 particiones**. Cada evento lleva como clave el
> **lead_id**, o sea el cliente: así todos los eventos de un mismo cliente caen en la misma partición
> y se procesan en orden.
> Dos **grupos de consumidores** leen el mismo tópico: notificaciones, que avisa al ingeniero, y el
> CRM, que actualiza el embudo de ventas. Cada grupo lleva su propia posición de lectura.»

**1:50 · Garantías (1 min)**
> «Confirmamos que un mensaje se procesó solo **después** de procesarlo. Eso da entrega **al menos
> una vez**: nunca se pierde, pero podría repetirse. Para que repetir no haga daño, los consumidores
> son **idempotentes**: notificaciones guarda el id de cada evento en Redis y si ya lo vio, lo
> ignora. Si un evento falla tres veces, va a una cola de mensajes muertos, la **DLQ**, y no bloquea
> a los demás.»

**2:50 · Señal a A:** «Agenda una reunión.»

**2:50 · La hora en el agendamiento (1 min 40 s)**
> «¿Qué hora usa el sistema? Toma el instante actual del **reloj del servidor en UTC**. Los
> contenedores no tienen reloj propio: comparten el del equipo anfitrión. El horario de atención está
> definido en **hora de Colombia**, zona `America/Bogota`, y la conversión se hace explícitamente en
> el código, así que no depende de la zona horaria configurada en el servidor.
> Los espacios se ofrecen de lunes a viernes de 8 a 11 y de 14 a 17, y sábados de 9 a 11, con al
> menos 2 horas de anticipación. Se envían con su desfase, `-05:00`, y en la base de datos se guardan
> como `TIMESTAMPTZ`, un instante absoluto.
> Si dos personas eligen la misma hora a la vez, un **índice único** en PostgreSQL solo acepta una; la
> otra recibe un 409 y el agente le ofrece otro horario.»

**4:30 · Señal a A:** «Muestra `make logs`.»
> «Aquí se ve `cita.agendada` publicada por la agenda y procesada por notificaciones, con el mismo
> correlation_id.»

**4:45 · Transición (15 s)**
> «Todo esto funciona cuando todo está arriba. Mi compañero va a tumbar servicios a propósito y a
> escalar.»

## Conceptos de Kafka, desde cero

### 1. Arquitectura orientada a eventos
- **Qué es:** los servicios no se llaman entre sí para avisar; publican **hechos** («pasó X») y
  quien esté interesado reacciona.
- **Para qué aquí:** el cotizador no necesita saber que existe notificaciones ni el CRM. Si mañana
  agregamos un servicio de analítica, se suscribe sin tocar el cotizador (**desacoplamiento**).
- **Si notificaciones está caído**, el cotizador sigue respondiendo; los eventos esperan en Kafka.

### 2. Broker, tópico y KRaft
- **Broker:** el servidor de Kafka que guarda los mensajes. Tenemos uno (`apache/kafka:3.8.0`).
- **Tópico:** una «categoría» de mensajes con nombre. `ventas.eventos` (eventos de negocio) y
  `ventas.eventos.dlq` (los que fallaron). Los crea el contenedor `kafka-init` en
  `docker-compose.yml`; la creación automática está apagada para no crear tópicos por error.
- **KRaft:** modo de Kafka que gestiona su propia coordinación con el protocolo de consenso
  **Raft**, sin el antiguo ZooKeeper. Un contenedor menos. En nuestro compose el mismo nodo es
  `broker,controller`.

### 3. Partición y offset
- **Partición:** el tópico se divide en partes; cada una es una lista ordenada de mensajes. Tenemos
  **3**. Permite que hasta 3 consumidores trabajen en paralelo.
- **Offset:** la posición de un mensaje dentro de su partición (0, 1, 2…). Cada grupo de consumidores
  recuerda hasta qué offset procesó.
- **Kafka no borra el mensaje al leerlo** (a diferencia de una cola clásica): se puede releer, y
  varios grupos leen lo mismo.

### 4. Clave de partición y orden
- **Qué es:** cada mensaje lleva una clave; Kafka aplica un hash a la clave para elegir la partición.
  Misma clave → misma partición → **mismo orden**.
- **En el sistema:** la clave es `lead_id` (`libs/comun/src/comun/eventos/kafka_productor.py`).
  Así, para un cliente, `lead.creado` → `cotizacion.generada` → `cita.agendada` se procesan en ese
  orden. Entre clientes distintos no importa el orden y se procesan en paralelo.

### 5. El sobre del evento (envelope)
- **En el sistema:** `libs/comun/src/comun/eventos/sobre.py`. Campos: `tipo` (p. ej.
  `cotizacion.generada`), `lead_id`, `datos`, `version`, `evento_id` (UUID único), `ocurrido_en`
  (UTC) y `correlation_id`.
- **Por qué `version`:** si el formato cambia, el consumidor sabe qué versión está leyendo.
- **Por qué `evento_id`:** es lo que permite detectar duplicados (idempotencia).

### 6. Productor: `acks=all` e idempotencia
- **`acks=all`:** el broker confirma solo cuando el mensaje quedó guardado en todas las réplicas
  sincronizadas (con un broker, en ese broker). No se da por enviado algo que no se guardó.
- **`enable.idempotence=true`:** si un envío se reintenta por un problema de red, Kafka detecta el
  duplicado y lo guarda una sola vez.
- **Si Kafka está caído:** publicar está envuelto en `try/except`; la cotización o la cita **se
  entregan igual** y el evento se registra como no entregado (`cotizador/casos_uso.py`,
  `agenda/casos_uso.py`). El aviso es secundario; responder al cliente es lo principal.

### 7. Consumer group (grupo de consumidores)
- **Qué es:** varias instancias que comparten el trabajo de leer un tópico. Kafka reparte las
  particiones: **cada partición la lee una sola instancia del grupo**.
- **En el sistema:** `grupo-notificaciones` (2 réplicas en la demo) y `grupo-crm`
  (`crm-consumidor`). Ambos leen **todos** los eventos, cada uno a su ritmo.
- **Límite:** con 3 particiones, como máximo 3 instancias activas por grupo; una cuarta queda en
  espera.

### 8. Rebalanceo
- **Qué es:** cuando entra o sale una instancia del grupo, Kafka redistribuye las particiones.
- **En el sistema:** al hacer `make escalar` o al caer una réplica de notificaciones, el log muestra
  «particiones asignadas» con las particiones nuevas (`on_assign` en `consumidor.py`). Lo demuestra la
  parte 4.

### 9. Commit manual y semánticas de entrega
- **Commit:** decirle a Kafka «ya procesé hasta este offset».
- **Las tres semánticas:**
  - *Como máximo una vez:* confirmo antes de procesar → si fallo, el mensaje se pierde.
  - **Al menos una vez** (la nuestra): confirmo **después** de procesar → si fallo, se reprocesa;
    nunca se pierde, pero puede repetirse.
  - *Exactamente una vez:* requiere transacciones de Kafka; más complejo.
- **En el sistema:** `enable.auto.commit = false` y `commit` justo después de procesar
  (`libs/comun/src/comun/eventos/consumidor.py`).

### 10. Consumidor idempotente
- **Qué es:** procesar el mismo mensaje dos veces tiene el mismo efecto que una vez.
- **En el sistema:** notificaciones revisa en Redis si el `evento_id` ya se procesó
  (`notificaciones/adaptadores/idempotencia.py`, se guarda 7 días) y lo marca **solo después** de
  enviar con éxito (`procesador.py`). Como Redis es compartido, tras un rebalanceo la otra réplica
  sabe qué se envió. El CRM es idempotente por `lead_id` (registrar dos veces actualiza, no
  duplica).
- **Por qué no exactly-once:** «al menos una vez + idempotencia» da el mismo resultado visible (el
  ingeniero recibe un solo aviso) con mucha menos complejidad.

### 11. Reintentos y DLQ (cola de mensajes muertos)
- **Qué es:** si un evento falla, se reintenta 3 veces con espera creciente; si sigue fallando, o
  si el mensaje tiene un formato inválido, se envía a `ventas.eventos.dlq` con el motivo en la
  cabecera.
- **Por qué:** un mensaje «envenenado» no puede bloquear la partición: los demás siguen
  procesándose y el malo queda guardado para revisarlo.

### 12. Lag
- **Qué es:** cuántos mensajes hay escritos que el grupo todavía no procesó (último offset escrito −
  último offset confirmado).
- **En el sistema:** el panel lo calcula por grupo y partición (`gateway/estado_sistema.py`). Si
  notificaciones se cae, el lag sube; al volver, baja a 0.

### 13. Consistencia eventual
- **Qué es:** los datos de distintos servicios no se actualizan en el mismo instante, pero terminan
  coincidiendo.
- **En el sistema:** cuando se agenda una cita, el CRM pasa el lead a `CITA_AGENDADA` unos
  milisegundos después, al leer el evento (`crm/casos_uso.py`, `aplicar_evento`). Es aceptable:
  nadie necesita ese dato en el mismo milisegundo.

### 14. Apagado limpio
- `docker stop` envía la señal SIGTERM; el consumidor termina el mensaje en curso, cierra y se va
  (`signal.signal(signal.SIGTERM, …)` en `consumidor.py`). Así se evitan reprocesos innecesarios.

## Conceptos de la hora, desde cero

### 1. UTC
- **Qué es:** el tiempo universal coordinado, la referencia mundial sin horario de verano. Colombia
  es **UTC−5** todo el año.
- **Por qué guardar en UTC:** un mismo instante no tiene ambigüedad, sin importar dónde esté el
  servidor. Es la práctica estándar en sistemas distribuidos.

### 2. Fecha «ingenua» vs «consciente» (naive vs aware)
- **Ingenua:** `2026-12-01 08:00` sin zona → no se sabe si son las 8 en Bogotá o en Madrid.
- **Consciente:** `2026-12-01T08:00:00-05:00` → instante exacto.
- **En el sistema:** el código trabaja siempre con fechas conscientes. La API de la agenda
  **rechaza** una fecha sin zona (`AwareDatetime` en `agenda/esquemas.py`, error 422).

### 3. ¿De dónde sale la hora actual?
- Del **reloj del sistema operativo del equipo anfitrión**. Un contenedor no es una máquina virtual:
  comparte el kernel con el host, así que lee el mismo reloj. En Windows con WSL2, el reloj es el de
  la VM Linux, que se sincroniza con Windows.
- En código: `datetime.now(UTC)` en `agenda/casos_uso.py`. El reloj es un **parámetro inyectable**
  (`reloj=`), y las pruebas usan un reloj fijo para que los resultados no dependan del día.

### 4. ¿En qué zona horaria está el servidor?
- En `docker-compose.yml` **no se define `TZ`**, así que los contenedores están en **UTC**.
- **No importa**, porque el código nunca usa la hora local del sistema: convierte explícitamente
  con `ZoneInfo("America/Bogota")` (constante `ZONA` en `agenda/dominio.py`).

### 5. Base de datos de zonas IANA (`zoneinfo`)
- **Qué es:** la base oficial de zonas horarias del mundo (incluye cambios históricos y horarios de
  verano). Python la usa con `zoneinfo`.
- **Por qué no restar 5 horas a mano:** porque si algún día se usa otra zona con horario de verano,
  la conversión seguiría siendo correcta sin cambiar código.

### 6. Horario de atención
- `services/agenda/src/agenda/disponibilidad.py`:
  - Lunes a viernes: 8, 9, 10, 14, 15 y 16 h (es decir, 8–11 y 14–17).
  - Sábados: 9 y 10 h.
  - Citas de 1 hora, en punto, con **2 horas de anticipación mínima** (`ANTICIPACION_MINIMA`).
- Las horas se interpretan en hora de Bogotá.

### 7. ISO 8601
- **Qué es:** el formato estándar de fechas, `2026-12-01T08:00:00-05:00`.
- **En el sistema:** `/disponibilidad` devuelve cada espacio en ISO 8601 con desfase y una etiqueta
  legible («martes 1/12 · 8:00 a. m.», función `etiqueta` en `agenda/esquemas.py`). El chat dice
  «hora de Colombia».

### 8. `TIMESTAMPTZ` en PostgreSQL
- **Qué es:** tipo de columna que guarda un **instante absoluto** (internamente en UTC). Al leerlo,
  el código lo convierte de nuevo a Bogotá.
- **En el sistema:** columna `inicio` de `agenda.citas` (`agenda/adaptadores/postgres.py`).

### 9. Evitar la doble reserva: índice único parcial
- **Qué es:** una restricción de la base de datos que no permite dos filas con el mismo valor…
  **solo** entre las filas que cumplen una condición.
- **En el sistema:** `CREATE UNIQUE INDEX citas_inicio_activa ON agenda.citas (inicio) WHERE estado
  = 'agendada'`. Dos citas activas a la misma hora → la segunda falla → `HorarioOcupado` → **HTTP
  409** → el chat dice «Ese horario se acaba de ocupar, elige otro». Una cita cancelada libera la
  hora.
- **Por qué en la base y no en el código:** si hay varias réplicas de agenda, ninguna sabe lo que hace
  la otra; la base de datos es el único árbitro común. Evita la **condición de carrera**.

### 10. El LLM y la fecha
- El prompt del LLM incluye «Hoy es …, hora de Colombia», calculado con
  `datetime.now(America/Bogota)` (`gateway/agente_llm/prompt.py`), para que entienda «mañana» o
  «el viernes».

### 11. Eventos, logs y recordatorio de 48 h
- `ocurrido_en` de cada evento y el `ts` de los logs van en **UTC**: así se pueden ordenar y comparar
  eventos de distintos servicios sin conversiones.
- El seguimiento a 48 h guarda el vencimiento como **timestamp Unix** (segundos desde 1970, no tiene
  zona horaria) en un ZSET de Redis; cada 30 s se revisan los vencidos.

### 12. Sincronización del reloj (NTP)
- **Qué es:** protocolo que mantiene el reloj del servidor alineado con relojes de referencia.
- **Por qué importa:** si el reloj del servidor está mal, la agenda ofrecería horas incorrectas.
  En Linux se revisa con `timedatectl`. En WSL2, si el reloj se desfasa tras suspender el portátil,
  se arregla con `sudo hwclock -s` o `wsl --shutdown`.

## Preguntas probables de la parte 3 (y cómo responder)

| Pregunta | Respuesta corta |
| --- | --- |
| ¿Por qué Kafka y no RabbitMQ? | Kafka guarda los eventos y permite que dos grupos (CRM y notificaciones) lean lo mismo y releer; RabbitMQ borra el mensaje al consumirlo. |
| ¿Por qué 3 particiones? | Permiten hasta 3 consumidores en paralelo por grupo; mostramos 2 réplicas y el rebalanceo. Se pueden aumentar. |
| ¿Cómo garantizan el orden? | Clave = `lead_id`: los eventos de un cliente van a la misma partición, y Kafka ordena dentro de una partición. |
| ¿Se pueden perder eventos? | Con Kafka arriba, no: `acks=all` y commit después de procesar. Si Kafka está caído, sí se pierde el aviso (la cotización no). Mejora: patrón *outbox* y 3 brokers. |
| ¿Se pueden duplicar avisos? | Kafka puede reentregar, pero el consumidor ignora `evento_id` ya procesados (Redis). |
| ¿Qué es la DLQ? | Tópico donde van los eventos que fallaron 3 veces o vienen mal formados, para no bloquear la partición. |
| ¿Qué es el patrón outbox? | Guardar el evento en la misma transacción que el dato (misma base) y publicarlo después; así nunca hay dato sin evento. Es la mejora propuesta. |
| ¿Qué hora toma el sistema? | El instante del reloj del servidor en UTC, convertido a America/Bogota para el horario y para mostrarlo. |
| ¿En qué zona está el servidor? | Los contenedores en UTC (no se define `TZ`). No influye porque la conversión es explícita en el código. |
| ¿Y si el servidor estuviera en otro país? | Igual. Solo importa que el reloj esté sincronizado (NTP). |
| ¿Y si el cliente está en otro país? | Ve los horarios marcados «hora de Colombia». La cita es un instante absoluto; mostrarla en su zona sería solo presentación. |
| ¿Qué pasa si dos personas eligen la misma hora? | El índice único de PostgreSQL acepta solo una; la otra recibe 409 y elige otra. Funciona con varias réplicas. |
| ¿Cómo se cambia el horario o la zona? | `HORAS_POR_DIA` en `disponibilidad.py` y `ZONA` en `dominio.py`. Mejora: variables de entorno. |
| ¿El PDF de la cotización muestra hora de Colombia? | Sí: avisos y PDF convierten a hora de Colombia (`notificaciones/fechas.py`); si faltara la base de zonas, usan UTC−5 fijo. |
| ¿Y si la agenda está caída? | El agente pide el horario preferido y escala al ingeniero (degradación elegante). |

---

# Chuleta (1 página, para repasar antes de entrar)

**Parte 2: gRPC**
- Regla: necesito respuesta → **gRPC**; solo aviso → **Kafka**.
- gRPC = RPC sobre **HTTP/2** con **Protocol Buffers**. Contratos en `proto/contratos/v1/`.
- Llamadas: `ObtenerServicio` y `Cotizar` (unary), `ListarServicios` (server-streaming).
- Recorrido: chat → gateway (HTTP) → CRM (REST) → cotizador (gRPC, 6 s) → catálogo (gRPC, 2 s,
  3 reintentos, circuit breaker 3 fallos/30 s, caché Redis) → motor de reglas → respuesta + evento.
- Códigos: reintento solo `UNAVAILABLE` y `DEADLINE_EXCEEDED`; `NOT_FOUND` no.
- `correlation_id` en metadata gRPC, cabeceras HTTP y eventos → logs JSON.
- El precio lo calcula el **motor de reglas**, no el LLM. Encadenamiento: P20 → P21, P22.

**Parte 3: Kafka**
- Tópico `ventas.eventos`, **3 particiones**, clave **`lead_id`** (orden por cliente). DLQ aparte.
- Productor: `acks=all` + idempotente. Si Kafka cae, la operación principal sigue.
- Grupos: `grupo-notificaciones` (2 réplicas) y `grupo-crm`; cada partición, una instancia.
- **Al menos una vez** (commit después de procesar) + **idempotencia** (`evento_id` en Redis).
- 3 reintentos → **DLQ**. **Lag** visible en el panel. KRaft = Kafka sin ZooKeeper.

**Parte 3: la hora**
- Instante: reloj del **host**, en **UTC** (`datetime.now(UTC)`). Contenedores en UTC (sin `TZ`).
- Horario en **America/Bogota** (UTC−5, sin horario de verano) con `zoneinfo`.
- L–V 8–11 y 14–17, sábado 9–11, citas de 1 h, **2 h** de anticipación.
- API exige fecha con zona; respuesta en ISO 8601 `-05:00`; base en **`TIMESTAMPTZ`**.
- Doble reserva: **índice único parcial** → 409 → «elige otro horario».
- Eventos y logs en UTC; recordatorio 48 h con timestamp Unix en Redis.
- Avisos y PDF también en hora de Colombia (`notificaciones/fechas.py`).
