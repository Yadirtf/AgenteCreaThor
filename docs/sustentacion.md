# Material de sustentación

## Hilo conductor (15 min)
1. **Problema** (1 min): un desarrollador independiente pierde ventas porque no responde a tiempo.
2. **Propuesta** (1 min): asistente 24/7 que cotiza con reglas auditables y solo involucra al
   humano cuando el cliente está calificado.
3. **Arquitectura** (4 min): diagrama del README, ADRs 0001–0003 y 0008.
4. **Sistema experto** (3 min): base de conocimiento, motor, explicación (ADR 0004).
5. **Demo** (5 min): [`demo.md`](demo.md).
6. **Conclusiones y limitaciones** (1 min).

## Cómo cubre cada materia

| Sistemas Distribuidos | Dónde |
| --- | --- |
| gRPC unary + server-streaming, deadlines, health | `proto/`, `services/catalogo`, `services/cotizador` |
| Kafka: topic con 3 particiones, clave `lead_id`, consumer groups, DLQ | `libs/comun/src/comun/eventos/` |
| Al menos una vez + idempotencia | `consumidor.py`, `notificaciones/procesador.py` |
| Tolerancia a fallos y degradación | ADR 0008, `chaos/`, panel de estado |
| Observabilidad: logs JSON con correlation_id | `libs/comun/src/comun/logs.py` |

| Sistemas Expertos | Dónde |
| --- | --- |
| Base de conocimiento (reglas SI-ENTONCES en YAML) | `cotizador/conocimiento/reglas_precio.yaml`, `crm/conocimiento/reglas_calificacion.yaml` |
| Memoria de trabajo | `libs/motor_inferencia/.../hechos.py` |
| Motor de inferencia (encadenamiento hacia adelante, refracción) | `motor.py`, `agenda.py` |
| Resolución de conflictos (prioridad / saliencia) | `agenda.py` |
| Módulo de explicación («¿por qué?») | `explicacion.py`, explicación visible en el chat |
| Adquisición de conocimiento sin tocar código | `esquema.py` valida el YAML al iniciar |
| Interfaz | Chat web guiado; Hermes/WhatsApp como interfaz con LLM |

## Limitaciones conocidas (y la mejora concreta)
- **Un solo broker Kafka** (punto único de falla en local) → 3 brokers, RF=3 y patrón outbox.
- **Sin TLS entre servicios** (red interna de Docker) → mTLS o service mesh en producción.
- **Token interno compartido** entre gateway, CRM y agenda → un token por servicio o OAuth2
  client credentials.
- **Sesiones del chat en memoria** → Redis para escalar el gateway horizontalmente.
- **El motor evalúa todas las reglas en cada ciclo** → Rete si la base crece a cientos de reglas.
- **WhatsApp con Baileys no es oficial** → WhatsApp Cloud API en producción.
- **Seguimiento a 48 h revisado por sondeo cada 30 s** en Redis (ZSET) → un planificador con
  tiempos exactos (p. ej. tópico de reintentos con retraso) si hubiera miles de leads.

## Preguntas probables
- **¿Por qué no dejar que el LLM calcule el precio?** No es determinista ni auditable; las reglas
  se prueban (una prueba por regla) y se explican.
- **¿Qué pasa si se cae Kafka?** Las operaciones principales siguen (cotizar, agendar); los avisos
  se pierden en local. En producción: 3 brokers + outbox.
- **¿Por qué un solo PostgreSQL?** Ahorro de RAM; cada servicio tiene su usuario y su esquema, así
  separarlo es cambiar una URL (ADR 0005).
- **¿Cómo escala?** Notificaciones hasta 3 instancias (una por partición); los servicios no
  guardan estado en memoria salvo las sesiones del gateway.
- **¿Cómo evitan duplicados?** Productor idempotente (`acks=all`) y consumidores que registran el
  `evento_id` en Redis; el CRM registra por `lead_id`.
- **¿Qué es el encadenamiento hacia adelante aquí?** P20 deduce «complejidad alta» de los recargos
  de otras reglas, y P21/P22 se disparan con ese hecho nuevo.
