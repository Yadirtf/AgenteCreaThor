# ADR 0013: Versión ligera en un solo Cloudflare Worker para uso personal

- Estado: aceptada (2026-12-01)

## Contexto
Tras la sustentación, el sistema se usará para vender de verdad. Mantener 13 contenedores
encendidos en un equipo propio o en un servidor cuesta dinero y atención. Cloudflare ofrece una
capa gratuita (Workers, D1, Queues, Cron) con la dirección `creathor.workers.dev` ya reservada.
La versión distribuida (Kafka, gRPC, Docker) debe quedar intacta en `main` porque es la que
se evalúa en Sistemas Distribuidos.

## Decisión
- Una carpeta `cloudflare/` con **un solo Worker en TypeScript**: sitio, chat, herramientas del
  agente, avisos y cron. Con un solo dueño de los datos, separar en varios Workers solo añadía
  llamadas de red y despliegues.
- El motor de inferencia y las bases de conocimiento se portan tal cual: mismos YAML, mismas
  reglas, mismas pruebas (P01-P22, L01-L12) en Vitest.
- Kafka pasa a Cloudflare Queues (gratis desde febrero de 2026). PostgreSQL y Redis pasan a D1.
  No se usa Workers KV: su cupo gratuito de 1.000 escrituras al día no alcanza para las sesiones.
- gRPC desaparece: las herramientas son funciones del mismo Worker.
- WhatsApp por webhook de la API oficial de Meta. El puente Baileys sigue sirviendo desde un
  PC, apuntando al Worker.
- Se omiten el panel de estado, la demo de caos y el servidor MCP.

## Consecuencias
- (+) Costo cero de infraestructura, sin servidores que mantener y con HTTPS incluido.
- (+) El conocimiento del sistema experto es el mismo en las dos versiones.
- (−) Dos implementaciones del motor (Python y TypeScript): un cambio en el motor se hace en
  las dos. Los YAML se copian a `cloudflare/src/conocimiento/` y deben mantenerse iguales.
- (−) Límite de 10 ms de CPU por invocación: el PDF puede excederlo en un arranque en frío. La
  cola reintenta el aviso sin repetir el texto. El plan pago lo resolvería.
- (−) Se pierde lo que mostraba el curso: escalado horizontal, rebalanceo y circuit breaker.
