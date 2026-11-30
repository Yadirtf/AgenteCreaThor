# 0008. Patrones de resiliencia: deadline, reintentos, circuit breaker, caché y DLQ

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
Regla de diseño: ninguna caída de un microservicio deja al cliente sin respuesta.

## Decisión
| Dependencia | Patrón | Dónde |
| --- | --- | --- |
| cotizador → catálogo | deadline 2 s + 3 reintentos con backoff (solo UNAVAILABLE / DEADLINE_EXCEEDED) + circuit breaker (3 fallos, 30 s) + caché Redis de la última copia | `cotizador/adaptadores/` |
| gateway → CRM | reintentos + cola de pendientes en segundo plano (registro idempotente por `lead_id`) | `gateway/pendientes.py` |
| gateway → agenda | plan B: pedir horario preferido y escalar al ingeniero | `gateway/conversacion/pasos_cierre.py` |
| productores → Kafka | `acks=all` + productor idempotente; si Kafka falla, la operación principal no se cae | `comun/eventos/` |
| consumidores | commit manual después de procesar (al menos una vez) + idempotencia por `evento_id` + 3 reintentos + DLQ | `comun/eventos/consumidor.py`, `notificaciones/` |

## Alternativas consideradas
- **Service mesh (Istio/Linkerd):** resiliencia sin código, pero desproporcionado para 8 GB de RAM.
- **Exactly-once con transacciones Kafka:** más complejo; idempotencia en el consumidor da el
  mismo efecto observable para avisos.

## Consecuencias
- (+) Los 6 escenarios de caos están cubiertos y tienen prueba automática o script.
- (−) Con el circuito abierto, los precios pueden estar desactualizados: se marca
  `catalogo_en_cache` y el agente lo dice.
