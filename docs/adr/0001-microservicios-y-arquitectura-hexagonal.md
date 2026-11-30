# 0001. Cinco microservicios con arquitectura hexagonal ligera

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
El sistema se sustenta en Sistemas Distribuidos (debe mostrar comunicación entre procesos,
tolerancia a fallos y escalado) y se usará en producción como vendedor 24/7.

## Decisión
Cinco servicios con una sola responsabilidad de negocio: catálogo, cotizador, CRM, agenda y
notificaciones. Dentro de cada uno, capas `dominio` (reglas puras, sin I/O), `puertos`
(interfaces) y `adaptadores` (gRPC, REST, Kafka, PostgreSQL, Redis). El código compartido vive en
`libs/` (motor de inferencia, eventos).

## Alternativas consideradas
- **Monolito modular:** más simple de operar, pero no permite demostrar caídas parciales,
  consumer groups ni circuit breakers, que son el núcleo de la materia.
- **Más servicios (p. ej. uno por canal):** más piezas sin más aprendizaje; supera la RAM disponible.

## Consecuencias
- (+) Se puede apagar un servicio en la demo y el resto sigue (degradación elegante).
- (+) El dominio se prueba sin Docker; los adaptadores se sustituyen por dobles en memoria.
- (−) Más complejidad operativa: se mitiga con Docker Compose y `make up`.
- (−) Consistencia eventual entre servicios (ver ADR 0003).
