# Evidencias (salidas reales del sistema en Docker)

## Parte 1 · gRPC (`make cliente`)

```text
[stream #1 ·   14.4 ms] landing-ia         Landing page con IA    $1,200,000
[stream #2 ·   14.6 ms] tiquetera-qr       Tiquetera QR           $2,500,000
[stream #3 ·   15.1 ms] hotelos            HotelOS                $3,500,000
[stream #4 ·   15.2 ms] app-android        App Android            $4,000,000
[stream #5 ·   15.4 ms] desarrollo-medida  Desarrollo a medida    $5,000,000
[unary] HotelOS: $3,500,000 COP · 6 sem
        Software de gestión hotelera con reservas, habitaciones, check-in y reportes.
```

Con grpcurl (reflexión no habilitada; se pasan los .proto):

```bash
grpcurl -plaintext -import-path proto -proto contratos/v1/catalogo.proto \
  -d '{"palabra_clave":"hotel"}' localhost:50051 contratos.v1.CatalogoService/ListarServicios
```

## Parte 2 · Kafka: dos consumidores del mismo grupo (`make escalar`)

Antes de escalar, una instancia tiene las 3 particiones; al llegar la segunda, Kafka rebalancea:

```text
notificaciones-1 | "msg": "particiones asignadas", "particiones": [0, 1, 2]
notificaciones-2 | "msg": "particiones asignadas", "particiones": [0, 1]
notificaciones-1 | "msg": "particiones asignadas", "particiones": [2]
```

Kafka UI (`http://localhost:8090`): grupo estable con 2 miembros y 3 particiones
([captura](kafka/kafka-ui-grupo-notificaciones.png)).

## Escenario 2 · consumidor caído sin pérdida de eventos

```text
$ ./chaos/caer.sh notificaciones && make simular N=20
grupo-notificaciones  lag_total: 20  (p0: 6, p1: 8, p2: 6)
$ ./chaos/restaurar.sh   # 15 s después
grupo-notificaciones  lag_total: 0
```

## Escenario 1 · catálogo caído

```text
$ ./chaos/caer.sh catalogo   # y se cotiza 4 veces
4200000 en_cache= True
cotizador | "circuit breaker cambió de estado", "de": "closed", "a": "open"
cotizador | "catálogo no disponible, usando caché", "causa": "CircuitBreakerError"
```

## Flujo completo con el mismo correlation_id

Lead → `Cotizar` (gRPC) → `cotizacion.generada` → CRM pasa a `cotizado` y califica con 60 puntos
→ `lead.calificado` → aviso al ingeniero. Todos los logs llevan `correlation_id: eda18e840d6a`.

## Web

Capturas de la conversación, la cotización explicada, la cita y el panel en [`web/`](web/).
