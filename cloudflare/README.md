# CreaThor en Cloudflare (versión ligera)

Versión para uso personal que corre **gratis** en un solo Cloudflare Worker. Conserva lo que
el cliente ve y lo que hace vender al agente:

- El sitio de CreaThor y el chat con la asesora (LLM por OpenRouter, con respaldo guiado sin LLM).
- El **sistema experto de precios**: `reglas_precio.yaml` con encadenamiento hacia adelante y
  explicación regla por regla. Es el mismo conocimiento que en `main`, portado a TypeScript.
- La calificación de leads con `reglas_calificacion.yaml`.
- La agenda en hora de Colombia, sin doble reserva.
- Los avisos al ingeniero por Telegram, con el PDF de la cotización y el seguimiento a 48 h.
- WhatsApp por webhook (API oficial de Meta), y Telegram también como canal para clientes.

No incluye el panel de estado, la demo de caos, Kafka UI ni el servidor MCP: eran para la
sustentación. La versión distribuida del curso sigue intacta en la rama `main`.

## Qué cambió respecto a `main`

| En `main` (curso) | Aquí (Cloudflare) | Por qué |
| --- | --- | --- |
| 5 microservicios + gateway en Docker | 1 Worker en TypeScript (`src/`) | Un solo despliegue, sin servidores. Python en Workers sigue limitado |
| gRPC y REST entre servicios | Llamadas a funciones dentro del Worker (`herramientas.ts`) | Ya no hay red entre servicios |
| Kafka (`ventas.eventos`) | Cloudflare Queues (`creathor-avisos`) | Reintentos sin servidor; incluido en el plan gratuito |
| PostgreSQL con un esquema por servicio | D1, que es SQLite administrado (`migrations/`) | Gratis hasta 5 GB |
| Redis (caché, idempotencia, seguimientos) | Tablas de D1 | KV gratis solo permite 1.000 escrituras al día |
| Hilo de seguimientos cada 30 s | Cron Trigger cada hora | Un Worker no tiene procesos de fondo |
| fpdf2 | pdf-lib | Librería JS sin dependencias nativas |
| Puente Baileys (Node, QR) | Webhook de WhatsApp Cloud API | Baileys necesita una conexión permanente |

Estructura:

```text
src/index.ts          entrada: fetch (sitio, /api/chat, webhooks), queue (avisos), scheduled (cron)
src/app.ts            arma las piezas para cada invocación
src/motor/            motor de inferencia genérico (encadenamiento hacia adelante)
src/conocimiento/     reglas_precio.yaml, reglas_calificacion.yaml, servicios.yaml
src/dominio/          catálogo, cotizador, CRM, agenda, fechas de Colombia, eventos
src/datos/            repositorios D1 (SQL parametrizado)
src/chat/             flujo guiado, LLM (cliente, herramientas, salvaguardas) y enrutador
src/avisos/           formato, PDF, Telegram, idempotencia y seguimientos
src/canales/          webhooks de Telegram y WhatsApp
public/               sitio estático (se sirve gratis, sin contar peticiones)
migrations/           esquema de D1
test/                 58 pruebas (npm test)
```

## Despliegue manual paso a paso

Si prefieres que GitHub lo haga por ti, salta a «Despliegue automático con GitHub».

Necesitas una cuenta de Cloudflare (plan gratuito) y Node.js 20 o superior. Todos los
comandos se ejecutan dentro de esta carpeta (`cloudflare/`).

### 1. Instalar y entrar a tu cuenta

```bash
cd cloudflare
npm install
npx wrangler login        # abre el navegador para autorizar
```

### 2. Elegir la dirección

La dirección pública será `https://<name>.<tu-subdominio>.workers.dev`. Tu subdominio de cuenta
es `creathor` y `name` en `wrangler.jsonc` es `mi`, así que la dirección es
`https://mi.creathor.workers.dev`. Si cambias `name`, Cloudflare crea un Worker nuevo: retira
el anterior (la cola solo admite un consumidor). Más adelante puedes conectar un dominio propio
desde el panel de Cloudflare.

### 3. Crear la base de datos D1

```bash
npx wrangler d1 create creathor
```

Copia el `database_id` que imprime y pégalo en `wrangler.jsonc`, en lugar de
`PEGA-AQUI-EL-ID-DE-D1`. Luego crea las tablas:

```bash
npm run db:remota         # = npx wrangler d1 migrations apply creathor --remote
```

### 4. Crear la cola de avisos

```bash
npx wrangler queues create creathor-avisos
```

Si no quieres usar Queues, borra el bloque `"queues"` de `wrangler.jsonc`. Los avisos se
enviarán igual, en segundo plano, pero sin reintentos.

### 5. Cargar los secretos

Cada comando te pide el valor (no queda en el repositorio ni en el historial):

```bash
npx wrangler secret put LLM_API_KEY              # clave de OpenRouter (sin ella: modo guiado)
npx wrangler secret put TELEGRAM_TOKEN           # token del bot de @BotFather
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET  # invéntalo: letras, números, _ y -, mínimo 20
```

`TELEGRAM_CHAT_ID` se carga en el paso 7, cuando sepas tu número de chat.

Las opciones que no son secretas están en `"vars"` de `wrangler.jsonc`: `NOMBRE_ASESORA`,
`LLM_MODELO`, `LLM_MAX_DIARIO` (tope de mensajes al LLM por día, para cuidar tu saldo de
OpenRouter; al llegar al tope el chat pasa al modo guiado) y `SEGUIMIENTO_HORAS`.

### 6. Publicar

```bash
npm test                  # 58 pruebas: motor, reglas, agenda, chat, avisos
npx wrangler deploy
```

Abre `https://mi.creathor.workers.dev/health`. Debe responder
`{"estado":"ok","chat":"llm","avisos":"cola"}`. Después abre la raíz y prueba el chat.

### 7. Conectar Telegram

Registra el webhook. Reemplaza `TOKEN` y `SECRETO` por los valores del paso 5:

```bash
curl "https://api.telegram.org/botTOKEN/setWebhook" \
  -d "url=https://mi.creathor.workers.dev/telegram/webhook" \
  -d "secret_token=SECRETO" \
  -d 'allowed_updates=["message","callback_query"]'
```

Escríbele `/id` a tu bot. Te responde tu número de chat. Cárgalo y vuelve a publicar:

```bash
npx wrangler secret put TELEGRAM_CHAT_ID
```

Desde ese momento:

- A tu chat llegan los avisos: lead calificado, cotización con PDF, cita agendada y seguimientos.
- En tu chat puedes escribir `/leads` (últimos leads) y `/citas` (próximas reuniones). Esto
  reemplaza al panel para el uso diario.
- Cualquier otra persona que le escriba al bot habla con la asesora, con las opciones como
  botones. Para desactivarlo, pon `"TELEGRAM_ATENDER_CLIENTES": "no"` en `wrangler.jsonc`.

### 8. Conectar WhatsApp (opcional)

**Opción A, en Cloudflare (API oficial de Meta).** Requiere una app en
[Meta for Developers](https://developers.facebook.com/) con el producto WhatsApp y un número
que no esté en uso en la app de WhatsApp.

1. En la app de Meta, copia el **token de acceso** (idealmente uno permanente de un usuario del
   sistema), el **Phone number ID** y el **App secret** (Configuración → Básica).
2. Carga los secretos. `WHATSAPP_VERIFY_TOKEN` lo inventas tú:

   ```bash
   npx wrangler secret put WHATSAPP_TOKEN
   npx wrangler secret put WHATSAPP_PHONE_ID
   npx wrangler secret put WHATSAPP_APP_SECRET
   npx wrangler secret put WHATSAPP_VERIFY_TOKEN
   ```

3. En WhatsApp → Configuración → Webhook, pon la URL
   `https://mi.creathor.workers.dev/whatsapp/webhook` y el mismo `WHATSAPP_VERIFY_TOKEN`.
   Suscríbete al campo `messages`.
4. Para probar solo con tu número, pon `"WHATSAPP_PERMITIDOS": "573001112233"` en
   `wrangler.jsonc` (vacío = atiende a todos).

Meta no cobra las respuestas dentro de las 24 h siguientes al mensaje del cliente. Revisa la
política vigente de precios de WhatsApp antes de abrirlo al público.

**Opción B, tu número secundario con Baileys.** El puente de la carpeta `whatsapp/` (en
`main`) no puede correr en un Worker, pero sí en tu PC, apuntando al Worker:

```bash
cd whatsapp && npm ci
GATEWAY_URL=https://mi.creathor.workers.dev npm start   # escanea el QR en http://localhost:8091
```

Funciona igual que antes, pero tu PC tiene que estar encendido.

## Despliegue automático con GitHub (recomendado)

El flujo `.github/workflows/desplegar-cloudflare.yml` publica solo cada vez que cambia la rama
`cloudflare`. Primero corre las pruebas. Después crea la base D1 y la cola si no existen, aplica
las migraciones, sube los secretos, publica, registra el webhook de Telegram y comprueba
`/health`. Con esto no necesitas los pasos 3 a 7 de arriba, y nunca pegas un secreto en un chat
ni en el repositorio.

### 1. Crear el token de Cloudflare

En Cloudflare, ve a **Mi perfil → API Tokens → Create Token → Create Custom Token**, con solo
estos permisos, todos en tu cuenta:

| Permiso | Nivel |
| --- | --- |
| Account · Workers Scripts | Edit |
| Account · D1 | Edit |
| Account · Queues | Edit |
| Account · Account Settings | Read |
| User · User Details | Read |

En *Account Resources* elige solo tu cuenta. Si quieres, pon una fecha de vencimiento (por
ejemplo, 1 año) y renuévalo al vencer.

El **Account ID** aparece en el panel de Workers, en la columna derecha.

### 2. Crear el entorno en GitHub

En el repositorio, ve a **Settings → Environments → New environment** y nómbralo `produccion`.
En *Deployment branches and tags* elige **Selected branches** y agrega `cloudflare`. Así, un PR
o cualquier otra rama no puede leer estos secretos.

Dentro de `produccion`, crea esto:

| Tipo | Nombre | Valor | ¿Obligatorio? |
| --- | --- | --- | --- |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | El Account ID | Sí |
| Secreto | `CLOUDFLARE_API_TOKEN` | El token del paso 1 | Sí |
| Secreto | `LLM_API_KEY` | Clave de OpenRouter | Recomendado (sin ella, el chat queda en modo guiado) |
| Secreto | `TELEGRAM_TOKEN` | Token de @BotFather | Recomendado |
| Secreto | `TELEGRAM_CHAT_ID` | Tu número de chat (ver abajo) | Recomendado |
| Secreto | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | De tu app de Meta | Solo si usas la opción A de WhatsApp |
| Secreto | `ADMIN_CLAVE` | Clave del panel `/admin/`, mínimo 12 caracteres (mejor una frase larga) | Para usar el panel |

`TELEGRAM_WEBHOOK_SECRET` no hace falta: el flujo lo deriva del token y registra el webhook solo.
Un secreto que dejes vacío no borra el valor que ya tenga el Worker.

**Para saber tu `TELEGRAM_CHAT_ID`:** despliega una vez con solo `TELEGRAM_TOKEN`, escríbele
`/id` a tu bot, guarda el número como secreto y vuelve a desplegar.

### 3. Desplegar

Cada push a la rama `cloudflare` que toque `cloudflare/` publica la nueva versión. Puedes ver
el resultado en la pestaña **Actions**, donde el resumen muestra la dirección publicada.

## Desarrollo local

```bash
cp .dev.vars.example .dev.vars   # opcional: claves para probar el LLM o Telegram
npm run db:local                 # crea las tablas en la D1 local
npm run dev                      # http://localhost:8787 (D1 y la cola se simulan en local)
npm test && npm run tipos
```

Para probar el cron en local: `npx wrangler dev --test-scheduled` y abre
`http://localhost:8787/__scheduled`.

## Uso diario

### Panel de administración (`/admin/`)

Entra a `https://mi.creathor.workers.dev/admin/` con tu `ADMIN_CLAVE`. La sesión dura 14 días
en ese dispositivo; cambiar la clave cierra todas las sesiones abiertas.

- **Inicio:** conversaciones por día, clientes nuevos, cotizaciones, reuniones y ganados en
  7, 30 o 90 días; embudo por etapa, de dónde llegan, lo más cotizado y el uso de la IA hoy.
- **Bandeja de clientes:** todos los leads con su etapa, búsqueda (`/`) y navegación con `J` y `K`.
- **Ficha:** lo que necesita, por qué tiene ese puntaje, sus cotizaciones (con el enlace que ve
  el cliente), reuniones, la conversación completa y tus notas privadas.
- **Etapas:** mueve al cliente a *Negociación*, *Ganado* o *Perdido* con un toque (con «Deshacer»).
  El agente nunca saca a un cliente de una etapa que tú decidiste.
- **Borrar datos:** cuando un cliente lo pida (Ley 1581), borra su ficha, cotizaciones, citas,
  notas y conversación de una vez.
- **Conversación con control:** en la ficha, «Tomar el control» pausa a la asesora y le
  respondes tú al cliente por su mismo canal (chat del sitio, Telegram o WhatsApp). Cada mensaje
  que te escriba mientras tanto te llega a Telegram. «Devolver a la asesora» la reactiva.
- **Propuesta formal:** en la ficha, «Crear propuesta» arma un borrador con la última
  cotización (alcance, valor, hitos con pagos que suman 100 %, condiciones). Lo ajustas, lo
  marcas como enviado y compartes el enlace `/p/<enlace>`; ves cuándo la abrió. El cliente la
  acepta o rechaza en su página y la puede guardar en PDF.
- **Proyectos:** al aceptarse una propuesta nace el proyecto con sus etapas. Marcas cada
  etapa (por empezar, en curso, lista) y publicas novedades; el cliente lo ve todo en su portal
  privado `/proyecto/<enlace>`.
- **Agenda:** próximas reuniones (con cancelar), tu horario semanal (toca o arrastra; se guarda
  solo) y días sin reuniones. La asesora y `/agendar` ofrecen solo esos espacios.
- **Catálogo › Reglas de precio:** enciende o apaga cada regla y ajusta sus porcentajes y
  semanas; el simulador muestra el precio de un caso antes y después de tus cambios. Las
  condiciones de cada regla siguen en `reglas_precio.yaml` (con sus pruebas).
- **Catálogo:** nombre, precio base, semanas, palabras clave y si se ofrece. Mientras no guardes
  nada, manda `src/conocimiento/servicios.yaml`; al guardar, el catálogo vive en D1.
- **Portafolio:** casos de éxito. Al publicar el primero aparece la sección en la portada y la
  página `/portafolio`.
- **Resumen diario:** a las 7:00 a. m. llega a tu Telegram un resumen con clientes nuevos,
  reuniones del día y cotizados sin agendar.
- **Exportar:** el botón de descarga de Clientes baja un CSV (abre directo en Excel) con los
  filtros que estés viendo. Cada exportación y cada borrado queda en el registro de privacidad.
- **Estado del sistema:** la píldora de Inicio lleva a `#/sistema`: Telegram, la IA (uso de
  hoy), WhatsApp y las tareas automáticas, cada una con qué hacer si algo falla.

### Postventa: soporte y reseñas

- **Soporte:** en su portal `/proyecto/<enlace>` el cliente reporta un fallo, pide un cambio o
  pregunta (marca si es urgente). Te llega a Telegram con un botón al proyecto; lo respondes y
  lo marcas resuelto en **Proyectos**, y la respuesta aparece en su portal. Funciona sin JavaScript.
- **Reseñas:** cuando el proyecto está terminado (o todas sus etapas listas), el portal le pide
  una reseña con estrellas. Solo sale en la portada si el cliente dio permiso y tú la publicas
  desde el proyecto; si la edita, vuelve a quedar oculta hasta que la revises.

### Versión en inglés (`/en/`)

La portada en inglés, con `hreflang` y enlace al español. Con la IA activa, la asesora responde
en inglés; sin IA (el modo guiado solo existe en español) ofrece seguir por WhatsApp en inglés.

### Tu panel de bolsillo en Telegram

Desde tu chat con el bot (el de `TELEGRAM_CHAT_ID`; el menú de comandos se registra al desplegar):

- `/hoy` cómo va el día · `/leads` últimos clientes · `/citas` reuniones de dos semanas.
- `/lead Ana` la ficha de un cliente por nombre, teléfono o id · `/nota W-123 texto` guarda una nota.
- **Preparación de reunión:** una hora antes de cada cita te llega la ficha del cliente con lo
  que le contó a la asesora.
- **Seguimiento con tu visto bueno:** el aviso de «cotizó y no agendó» trae un botón para
  escribirle de tu parte (Telegram o WhatsApp) o, si llegó por la web, abrir WhatsApp con el
  mensaje listo. Queda anotado en su ficha.

Seguridad: cookie firmada (HMAC) `HttpOnly`, `Secure` y `SameSite=Strict`; máximo 8 intentos de
clave cada 15 minutos por IP; las peticiones que cambian datos exigen el mismo origen y la
cabecera `X-CreaThor`; CSP estricta y sin indexar en buscadores.

### Cotización para el cliente (`/c/<enlace>`)

Cada cotización tiene un enlace privado de 128 bits (imposible de adivinar). En el chat web aparece
como una tarjeta; por WhatsApp y Telegram el cliente recibe además el PDF. La página explica el
precio regla por regla y ofrece descargar el PDF, compartir y agendar.

### Páginas públicas

- `/agendar.html`: día, hora, modalidad y datos (con autorización). Desde una cotización
  (`?c=<enlace>`) no vuelve a pedir datos. Al confirmar ofrece Google Calendar y un `.ics`.
- `/cotizar.html`: cotizador rápido sin chat. El precio se recalcula en vivo con el mismo motor
  de reglas; si el cliente deja su nombre y WhatsApp recibe la cotización formal con enlace y PDF.
- `/servicios/<id>`: una página por servicio activo, generada desde el catálogo, con datos
  estructurados para Google.
- `/preguntas.html`: preguntas frecuentes. `/portafolio`: los casos publicados.

- **Cambiar las reglas.** Servicios, precios base y los números de cada regla se editan en el panel. Para crear reglas o cambiar sus condiciones, edita los YAML de `src/conocimiento/` y ejecuta
  `npm test && npx wrangler deploy`. Si una regla tiene un error de formato, el Worker no arranca
  y las pruebas lo detectan antes.
- **Ver los logs en vivo:** `npx wrangler tail`. Sin Telegram configurado, los avisos aparecen ahí.
- **Consultar los datos:**

  ```bash
  npx wrangler d1 execute creathor --remote --command "SELECT nombre, telefono, etapa, puntaje FROM leads ORDER BY creado_en DESC LIMIT 20"
  npx wrangler d1 execute creathor --remote --command "SELECT * FROM citas WHERE estado = 'agendada' ORDER BY inicio"
  ```

- **Exportar una copia de seguridad:** `npx wrangler d1 export creathor --remote --output respaldo.sql`.

## Límites de la capa gratuita que afectan el uso real

Datos de la documentación de Cloudflare a diciembre de 2026. Los cupos diarios se reinician a
las 00:00 UTC, que son las 7:00 p. m. en Colombia.

| Límite (plan Free) | Qué significa para CreaThor |
| --- | --- |
| **10 ms de CPU por invocación** | Esperar al LLM o a Telegram no cuenta: el chat cabe de sobra. El PDF tarda unos 3 ms con el Worker activo, pero en un arranque en frío puede pasar de 10 ms. Si pasa, la cola reintenta el aviso sin repetir el mensaje de texto. Si ves PDFs que faltan seguido, el plan Workers Paid (5 USD/mes) sube el límite a 30 s |
| 100.000 peticiones al día | El sitio y las imágenes no cuentan (assets). Solo cuentan los mensajes del chat y los webhooks |
| D1: 100.000 filas escritas al día, 5 GB | Cada mensaje del chat escribe de 2 a 4 filas (sesión y contadores), unos 25.000 mensajes al día |
| D1: 5 millones de filas leídas al día | Sin problema para este volumen |
| Queues: 10.000 operaciones al día, retención de 24 h | Cada aviso usa unas 3 operaciones, unos 3.000 avisos al día. Un aviso que falle más de 24 h se pierde |
| Cron Triggers: 5 por cuenta | Este Worker usa 1 (cada hora). Los seguimientos llegan con hasta 1 h de diferencia |
| Trabajo en segundo plano: 30 s después de responder | Los webhooks de Telegram y WhatsApp responden de inmediato y la asesora contesta en segundo plano. Una respuesta del LLM que tarde más de 30 s se corta, y el cliente no recibe ese mensaje |
| 50 subpeticiones por invocación | El LLM usa como máximo 6 llamadas por mensaje |
| Workers Logs: 200.000 eventos al día, 3 días | Suficiente; `wrangler tail` ve los logs en vivo |

Costos fuera de Cloudflare: OpenRouter cobra por uso del modelo (`LLM_MAX_DIARIO` pone el
tope) y Meta puede cobrar conversaciones de WhatsApp fuera de la ventana de 24 h.

## Seguridad

- Ningún secreto en el repositorio: todo con `wrangler secret put`. `.dev.vars` está ignorado.
- El webhook de Telegram exige el `secret_token` y el de WhatsApp verifica la firma
  `X-Hub-Signature-256` con el App secret. Ambos comparan en tiempo constante.
- `/api/chat` rechaza otros orígenes, valida tamaños y limita a 30 mensajes por minuto por IP.
- El precio lo decide el motor de reglas. El LLM no puede inyectar hechos (lista blanca de
  requisitos), no cotiza ni agenda sin registro, y no guarda datos sin consentimiento
  (Ley 1581 de 2012).
- SQL siempre parametrizado. Un índice único en D1 impide dos citas a la misma hora.
