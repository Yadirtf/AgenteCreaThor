# 0011. Panel administrativo con un operador de Docker en lista blanca

- Estado: retirada (2026-12-01)
- Fecha: 2026-12-01

> **Retirada.** El panel administrativo solo hacía falta para la sustentación y se quitó para
> el uso personal del sistema: ya no existen `/admin.html`, `/api/admin/*`, `ADMIN_USUARIO` ni
> `ADMIN_CLAVE`. El `operador` sigue, reducido a la autocuración de
> [ADR 0012](0012-autorecuperacion.md), sin API ni acciones manuales. Se conserva este
> documento como registro histórico.

## Contexto

El panel de estado (`panel.html`) solo mostraba verde/rojo y el lag de Kafka. Para operar el
sistema (y para la sustentación) hace falta ver la arquitectura en vivo y actuar sobre ella:
reiniciar o detener un servicio para demostrar la tolerancia a fallos, escalar consumidores de
Kafka, revisar clientes, cotizaciones y citas, y probar los avisos por Telegram.

Actuar sobre contenedores requiere el socket de Docker, que equivale a acceso de root al
equipo anfitrión. Exponerlo al gateway (que es público y conversa con clientes) sería un riesgo
inaceptable.

## Decisión

1. **Panel en el gateway** (`/admin.html` + `/api/admin/*`), protegido con usuario y clave de
   `.env` (`ADMIN_USUARIO`, `ADMIN_CLAVE`). Sin clave, el panel queda apagado.
   - Cookie de sesión firmada con HMAC-SHA256, `HttpOnly` y `SameSite=Strict`, que vence en
     8 h; el secreto es aleatorio por proceso.
   - Comparación de credenciales en tiempo constante y máximo 5 intentos por minuto por IP.
   - Las acciones exigen la cabecera `X-CreaThor-Admin` (defensa CSRF adicional) y quedan en
     una bitácora (quién, qué, cuándo, resultado).
2. **Nuevo servicio `operador`**: el único con el socket de Docker. Habla con la Docker Engine
   API (sin CLI) y solo ejecuta lo que permite su **lista blanca** (`politica.py`):
   - reiniciar / detener / iniciar: catálogo, cotizador, crm, crm-consumidor, agenda,
     notificaciones y redis. Nunca gateway, operador, postgres ni kafka.
   - escalar: solo `notificaciones` y `crm-consumidor`, de 1 a 3 réplicas (3 = particiones de
     `ventas.eventos`; una cuarta réplica quedaría ociosa).
   - Sin puerto publicado, token interno obligatorio (no arranca sin él), sistema de archivos de
     solo lectura, `cap_drop: ALL` y `no-new-privileges`.
3. **Diagrama dirigido por datos**: la topología (nodos, conexiones y protocolos) vive en
   `gateway/admin/topologia.py`; el navegador la colorea con las sondas de salud, el estado de
   los contenedores y el lag de Kafka cada 3 s.

## Alternativas consideradas

- **Montar el socket en el gateway**: descartada; un fallo en el chat expondría el equipo.
- **docker-socket-proxy (Tecnativa)**: filtra por tipo de endpoint, pero para reiniciar hay que
  habilitar `POST /containers`, lo que también permite crear contenedores privilegiados.
- **Portainer**: potente, pero es otra plataforma con su propio usuario administrador y no
  conoce el dominio (leads, citas, lag por grupo).

## Consecuencias

- Se puede demostrar caídas, recuperación y reparto de particiones desde el navegador.
- Escalar desde el panel clona la réplica existente (mismas etiquetas de Compose), así que
  `docker compose ps` la reconoce; `docker compose up` posterior vuelve a la escala del archivo.
- La bitácora vive en memoria del gateway: se pierde al reiniciarlo (suficiente para la demo;
  en producción iría a una base de datos o al log centralizado, donde ya se registra).
