# Guía personal · Demo en vivo

Para el **integrante A**, que maneja el equipo durante toda la exposición. No expones una parte:
ejecutas lo que pide quien está hablando, en el momento exacto. Esta guía dice **qué hacer**, **qué
debe verse** y **qué hacer si algo falla**, y explica lo que muestras para que puedas responder si
el jurado te pregunta.

## Antes de entrar (15 minutos antes)

```bash
cd ~/proyectos/AgenteCreaThor
make pull        # con buena conexión (si no se hizo antes)
make up          # levanta los 12 contenedores
make escalar     # 2 réplicas de notificaciones (necesario para la parte 4)
make estado      # todos deben decir "healthy"
```

Abre y deja listas:
1. Pestaña 1: el sitio y chat → `http://localhost:8080`
2. Pestaña 2: el panel → `http://localhost:8080/panel.html` (todo en verde)
3. Pestaña 3: Kafka UI → `http://localhost:8090` (tópico `ventas.eventos`, 3 particiones)
4. Terminal Ubuntu en la carpeta del proyecto, con letra grande (Ctrl + `+`).
5. Una segunda terminal con `make logs` corriendo.
6. El video de respaldo a mano.

Haz una cotización de prueba completa para «calentar» la caché del catálogo en Redis: sin esa
primera cotización, el escenario de caída del catálogo no tiene copia de respaldo.

## Señales y acciones, en orden

| Diapositiva | Quién habla | Cuando te dice… | Tú haces | Debe verse |
| --- | --- | --- | --- | --- |
| 3 · Arquitectura | B | «Muestra los contenedores» | En la terminal: `docker compose ps`; luego pestaña del panel | 12 contenedores `healthy`; panel en verde |
| 8 · Recorrido | Inge | «Cotiza un sistema para un hotel…» | En el chat: «Tengo un hotel y quiero un sistema de reservas con pagos en línea, para unos 150 usuarios, lo necesito urgente» y sigue las preguntas del agente | La cotización con rango de precio |
| 8 · Recorrido | Inge | «Muestra las reglas» | Señala la explicación de la cotización en el chat | P01, P02, P10, P20, P21, P22 |
| 8 · Recorrido (opcional) | Inge | «make logs» | Terminal de logs | Líneas JSON con el mismo `correlation_id` en gateway, cotizador y catálogo |
| 10 · Kafka | Inge | «Abre Kafka UI» | Pestaña 3 → Topics → `ventas.eventos` → Messages | 3 particiones, mensajes con clave = lead_id |
| 12 · Hora | Inge | «Agenda una reunión» | En el chat: «Sí, agendar reunión» y elige un horario | Espacios «hora de Colombia» y la cita confirmada |
| 12 · Hora | Inge | «make logs» | Terminal de logs | `cita.agendada` publicada y procesada por notificaciones |
| 13 · Caos | C | «Tumba el catálogo» | `./chaos/caer.sh catalogo` y vuelve a cotizar en el chat | Catálogo en rojo; cotización con aviso de precio de caché |
| 13 · Caos | C | «Tumba notificaciones y simula» | `./chaos/caer.sh notificaciones` y `make simular N=20` | En el panel, el lag sube |
| 13 · Caos | C | «Restaura» | `./chaos/restaurar.sh` | El lag baja a 0 |
| 13 · Caos | C | «Tumba una réplica» | `./chaos/caer.sh notificaciones-1` | En los logs: «particiones asignadas» con las 3 particiones |
| 13 · Caos (si hay tiempo) | C | «Tumba la agenda» | `./chaos/caer.sh agenda` y pide agendar en el chat | El agente pide el horario preferido y escala |
| 16 · Cierre | C | «Restaura» | `./chaos/restaurar.sh` | Panel en verde |

`make simular` usa `uv` en tu equipo. Si no lo tienes instalado, en vez de simular haz 2 o 3
cotizaciones rápidas en el chat: también generan eventos y el lag sube igual.

## Qué estás mostrando (por si te preguntan)

- **Panel de estado:** consulta la salud de cada servicio (sonda gRPC o `/health`) y el **lag** de
  los grupos de Kafka: mensajes escritos que el grupo aún no procesó.
- **Kafka UI:** interfaz web para ver tópicos, particiones, mensajes y grupos de consumidores.
- **`correlation_id`:** identificador de cada conversación que viaja por todos los servicios; con él
  se sigue una misma petición en los logs.
- **`make simular N=20`:** publica 20 eventos de prueba en Kafka (`tools/simulador_eventos.py`).
- **`chaos/caer.sh`:** detiene un contenedor con `docker compose stop` (o una réplica concreta con
  `docker stop`). **`chaos/restaurar.sh`** los vuelve a levantar.
- **Rebalanceo:** al caer una réplica de notificaciones, Kafka le pasa sus particiones a la otra.
- **Cotización:** el precio lo calcula el motor de reglas, nunca el LLM. Si no hay clave de
  OpenRouter, el chat funciona en modo guiado por botones; el precio es el mismo.

## Si algo falla

| Problema | Qué hacer |
| --- | --- |
| Un contenedor no está `healthy` al inicio | `make up` otra vez; espera 30 s; `make estado` |
| El chat no responde | Recarga la página; si sigue, revisa `docker compose ps gateway` |
| El LLM tarda o falla (sin internet) | Continúa: el chat cae al modo guiado; dilo en voz alta: «sin internet, el chat sigue en modo guiado» |
| Al tumbar el catálogo la cotización falla | No hubo cotización previa (caché vacía). Dilo: «sin copia previa el sistema avisa que no puede calcular y escala al ingeniero». Restaura y sigue |
| El lag no sube | Haz más cotizaciones o `make simular N=50` |
| `./chaos/caer.sh: Permission denied` | `chmod +x chaos/*.sh` |
| El equipo se cuelga | Pasa al video de respaldo sin detenerte |

Frase para cualquier imprevisto: «Esto es justamente un fallo parcial; miren cómo responde el
sistema.» Luego sigue con el plan B.

## Chuleta

- Antes: `make up`, `make escalar`, 3 pestañas, `make logs`, una cotización de prueba.
- Parte 2: cotizar hotel (pagos, 150 usuarios, urgente) → mostrar reglas.
- Parte 3: Kafka UI → agendar → `make logs`.
- Parte 4: `caer.sh catalogo` → `caer.sh notificaciones` + `make simular N=20` → `restaurar.sh` →
  `caer.sh notificaciones-1` → `restaurar.sh`.
