# 0005. Un PostgreSQL con un esquema por servicio

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
Cada microservicio debe ser dueño de sus datos, pero los equipos de la demo tienen 8 GB de RAM.

## Decisión
Una instancia PostgreSQL 16 con esquemas `catalogo`, `cotizaciones`, `crm` y `agenda`. Cada
servicio usa su propio usuario con permisos solo sobre su esquema.

## Alternativas consideradas
- **Una base por servicio:** aislamiento total, pero 4 instancias consumen ~1 GB más.

## Consecuencias
- (+) Ahorro de recursos; separar después es cambiar una URL de conexión.
- (−) La instancia es un punto único de falla compartido en local.
