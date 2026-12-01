# 0012. Autorecuperación: reinicio por Docker y autocuración de servicios colgados

- Estado: aceptada
- Fecha: 2026-12-01

## Contexto

Pregunta típica del jurado: «si un servicio se cae de madrugada, ¿quién lo levanta?».
Hay dos tipos de caída:

1. **El proceso termina** (excepción no controlada, falta de memoria, el contenedor muere).
2. **El proceso sigue vivo pero no responde** (bloqueo, bucle, conexión colgada). Docker lo
   marca *unhealthy* con el healthcheck, pero **no lo reinicia**: la política de reinicio solo
   mira si el proceso terminó.

Antes de esta decisión, los microservicios cubrían el caso 1, pero Kafka, PostgreSQL y Redis no
tenían política de reinicio y nadie atendía el caso 2.

## Decisión

- **Caso 1:** `restart: unless-stopped` en todos los contenedores de larga vida (microservicios,
  gateway, operador, Kafka, PostgreSQL, Redis, Kafka UI). Docker los levanta en segundos y
  también al encender el equipo. No los levanta si alguien los detuvo a propósito
  (`docker compose stop`): así funcionan las demos de caos.
- **Caso 2:** el servicio `operador`, único con el socket de Docker, revisa cada 15 s las
  réplicas *unhealthy* de su lista blanca (`politica.py`) y las reinicia, con una espera de
  120 s por réplica para no entrar en bucle mientras arranca. Cada reinicio queda en sus logs
  (`docker compose logs operador`). No publica puertos ni tiene API: solo vigila.
- Para probarlo a mano: `docker compose kill -s SIGSTOP cotizador` congela el proceso sin
  matarlo. A los ~75 s el healthcheck lo marca *unhealthy* (10 sondas fallidas × 5 s) y a los
  ~95 s ya está reiniciado y en verde.
- Actualización 2026-12-01: el panel administrativo (ADR 0011) se retiró; el operador quedó
  solo con esta función.

## Alternativas consideradas

- **Contenedor `willfarrell/autoheal`:** hace lo mismo, pero es otra imagen con el socket de
  Docker y sin lista blanca. El operador propio mantiene la lista blanca en el código.
- **Kubernetes (liveness probes):** resuelve ambos casos de forma nativa, pero es
  desproporcionado para un equipo de 8 GB y para el alcance del curso.

## Consecuencias

- Mientras el servicio se recupera, los patrones de ADR 0008 (reintentos, circuit breaker,
  caché, cola de pendientes, DLQ) evitan que el cliente se quede sin respuesta, y Kafka conserva
  los eventos: el consumidor retoma desde su último offset.
- Postgres y Kafka quedan fuera de la autocuración por la lista blanca (solo los reinicia la
  política de Docker si su proceso termina).
- `docker kill` cuenta como parada manual: para probar el caso 1 hay que hacer que el proceso
  termine solo (p. ej. `docker compose exec redis redis-cli shutdown nosave`).
