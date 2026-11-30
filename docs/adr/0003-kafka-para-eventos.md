# 0003. Kafka (modo KRaft) para eventos de dominio

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
Hechos como `cotizacion.generada` o `cita.agendada` interesan a varios servicios y ninguno debe
frenar la conversación con el cliente.

## Decisión
Topic `ventas.eventos` (3 particiones, clave `lead_id` para orden por cliente) y
`ventas.eventos.dlq`. Entrega *al menos una vez* (commit manual tras procesar) + consumidores
idempotentes (`evento_id` registrado en Redis). Sobre JSON versionado (`version`).

## Alternativas consideradas
- **RabbitMQ:** cola clásica; el mensaje desaparece al consumirse. Kafka conserva el log, permite
  releer la historia y demostrar con offsets que nada se perdió durante una caída.
- **Llamadas síncronas:** acoplan disponibilidad; si notificaciones cae, el cliente esperaría.

## Consecuencias
- (+) Desacople en tiempo, espacio y carga; escalado por particiones.
- (−) Un solo broker es punto único de falla en local. En producción: 3 brokers, RF=3 y patrón
  *outbox* en los productores.
- (−) Consistencia eventual: el CRM puede tardar segundos en reflejar una cotización.
