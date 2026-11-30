# 0002. gRPC para llamadas internas síncronas, REST hacia afuera

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
El cotizador necesita el precio base del catálogo para responder, y el agente necesita la
cotización para contestar al cliente: son dependencias síncronas.

## Decisión
gRPC (contratos `.proto`) entre gateway/cotizador y catálogo/cotizador, con *deadline* de 2 s,
`grpc.health.v1` y `correlation_id` en la metadata. REST (FastAPI) en CRM y agenda, cuyos
consumidores podrían ser un navegador o un tercero.

## Alternativas consideradas
- **REST en todo:** más simple, pero sin contrato tipado, sin streaming y sin deadlines nativos.
- **gRPC en todo:** los navegadores no hablan gRPC sin un proxy (gRPC-Web).

## Consecuencias
- (+) Errores de contrato en compilación; streaming para listar servicios uno a uno.
- (−) Hay que generar stubs (`make proto`) y depurar con `grpcurl`.

**Regla resumida:** si necesito la respuesta para seguir → gRPC con deadline y plan B; si solo
aviso que algo ocurrió → evento en Kafka.
