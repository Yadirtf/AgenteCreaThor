# Guion de la demo (6–8 minutos)

Antes de entrar al salón: `make pull` con buena conexión, `make up`, `make escalar` y abrir tres
pestañas: el sitio (`http://localhost:8080`), el panel (`/panel.html`) y Kafka UI
(`http://localhost:8090`). Ten a mano el video de respaldo.

| Min | Qué se hace | Qué se dice |
| --- | --- | --- |
| 0:00 | Panel todo en verde; Kafka UI con `ventas.eventos` y 3 particiones | «5 microservicios, gRPC para lo que necesita respuesta, Kafka para lo que ya pasó» |
| 0:45 | En el chat, un «dueño de hotel» pide reservas, pagos en línea, 150 usuarios, urgente | «El LLM no decide el precio: lo calcula un motor de reglas» |
| 2:00 | Se muestra la cotización con las reglas P01, P02, P10, P20, P21, P22 | «P20 y P21 se activaron por encadenamiento hacia adelante con hechos derivados» |
| 2:45 | Se agenda la cita; `make logs` muestra el aviso al ingeniero | «Mismo correlation_id en todos los servicios» |
| 3:30 | `./chaos/caer.sh catalogo` y se vuelve a cotizar | «Circuit breaker abierto; cotiza con la caché y lo avisa» |
| 4:30 | `./chaos/caer.sh notificaciones` y `make simular N=20` | «El lag crece en el panel: los eventos esperan en Kafka» |
| 5:15 | `./chaos/restaurar.sh` | «El lag baja a 0 sin perder ni duplicar avisos (idempotencia)» |
| 5:45 | `./chaos/caer.sh notificaciones-1` | «Rebalanceo: la instancia viva toma las 3 particiones» |
| 6:15 | `./chaos/caer.sh agenda` y se intenta agendar | «El agente pide horario preferido y escala al ingeniero» |
| 7:00 | `./chaos/restaurar.sh` y cierre | «¿Qué pasaría si todo fuera síncrono? Una caída tumbaría la conversación» |

**Plan B:** si falla la red del salón, todo corre local (el chat guiado no usa internet). Si falla
el equipo, se reproduce el video.

**Extra (PDF y seguimiento):** levanta con `SEGUIMIENTO_HORAS=0.02 make up`, cotiza sin agendar y
en ~2 min `make logs` muestra «⏰ Seguimiento 1/2». El PDF llega como documento por Telegram (o
queda en `/tmp/cotizaciones` del contenedor si no hay token). Agendar la cita cancela el recordatorio.
