# Guía de instalación paso a paso

Esta guía lleva a cualquier integrante del equipo **desde un computador vacío hasta el sistema
funcionando**: el sitio con el chat, el panel, Kafka, los avisos por Telegram y el canal de
WhatsApp. Sigue las etapas **en orden**. Cada paso termina con **✅ Cómo saber que salió bien**:
no avances hasta verlo.

> Convenciones: los bloques `así` son comandos que copias y pegas en la terminal, línea por línea.
> Donde veas `<algo>` reemplázalo por tu valor (sin los signos `<` `>`).

## Resumen (para quien ya tiene Docker)

```bash
git clone https://github.com/Yadirtf/AgenteCreaThor.git
cd AgenteCreaThor
cp .env.example .env          # edita las claves (etapa 3)
make up                       # construye y levanta todo (5–10 min la primera vez)
make escalar                  # segunda instancia de notificaciones
make probar-telegram          # opcional: prueba los avisos
make whatsapp                 # opcional: canal WhatsApp, QR en http://localhost:8091
```
Abre http://localhost:8080 (sitio y chat) y http://localhost:8080/admin.html (panel
administrativo; define antes `ADMIN_CLAVE` en `.env`).

---

## Etapa 0. Antes de empezar

| Necesitas | Detalle |
| --- | --- |
| Computador | 8 GB de RAM como mínimo (16 GB ideal) y ~8 GB libres en disco |
| Internet | Para descargar todo la primera vez; luego la demo funciona sin internet (salvo LLM, Telegram y WhatsApp) |
| Permisos | Poder instalar programas (administrador en Windows) |
| Opcional | Clave de OpenRouter, un bot de Telegram y un número de WhatsApp secundario (etapa 3) |

| Tiempo aproximado | |
| --- | --- |
| Instalar programas (una sola vez) | 20–40 min |
| Primer arranque | 5–10 min |
| Arranques siguientes | ~1 min |

---

## Etapa 1. Instalar los programas

Elige **solo** la sección de tu sistema operativo.

### Windows 10/11 (con WSL2) — recomendado para el equipo

En Windows el proyecto se usa **dentro de Ubuntu (WSL2)**, no en PowerShell ni en CMD. Así
funcionan `make` y los scripts.

**1.1 Instalar Ubuntu (WSL2)**
1. Clic derecho en el menú Inicio → **Terminal (Administrador)** o **PowerShell (Administrador)**.
2. Ejecuta:
   ```powershell
   wsl --install -d Ubuntu
   ```
3. **Reinicia** el computador.
4. Al volver se abre la ventana de Ubuntu y pide crear un **usuario y contraseña** de Linux
   (pueden ser distintos a los de Windows; al escribir la contraseña no se ve nada, es normal).
   Anótalos.

✅ En PowerShell, `wsl -l -v` muestra `Ubuntu` con `VERSION 2`.

**1.2 Instalar Docker Desktop**
1. Descarga e instala: https://www.docker.com/products/docker-desktop/
   Durante la instalación deja marcado **Use WSL 2 instead of Hyper-V** (o *WSL 2 based engine*).
2. Abre **Docker Desktop** y espera a que diga *Engine running* (abajo a la izquierda).
3. Ve a ⚙️ **Settings → Resources → WSL integration**, activa **Ubuntu** y pulsa
   **Apply & restart**.
4. (Si aparece) en **Settings → Resources → Advanced** asigna al menos **6 GB** de memoria.

> Docker Desktop debe estar **abierto** cada vez que uses el proyecto.

**1.3 Instalar git, make y uv dentro de Ubuntu**
1. Abre **Ubuntu** desde el menú Inicio.
2. Copia y pega (te pedirá la contraseña de Linux):
   ```bash
   sudo apt update && sudo apt install -y git make curl
   curl -LsSf https://astral.sh/uv/install.sh | sh
   source ~/.bashrc
   ```

✅ Dentro de Ubuntu, estos comandos muestran una versión y no un error:
```bash
docker --version
docker compose version
git --version
make --version
uv --version
```
Si `docker` no se encuentra, revisa el punto 3 de 1.2 (WSL integration) y reabre Ubuntu.

> **Importante:** trabaja siempre en las carpetas de Ubuntu (por ejemplo `~/proyectos`), **no**
> en `C:\Users\...` ni en `/mnt/c/...`: ahí todo es lento y los scripts pueden fallar.
> Para abrir el proyecto en VS Code: instala la extensión **WSL** y escribe `code .` desde Ubuntu.

### Linux (Ubuntu/Debian)

```bash
curl -fsSL https://get.docker.com | sh     # Docker Engine + Compose
sudo usermod -aG docker $USER               # usar docker sin sudo
newgrp docker                               # o cierra sesión y vuelve a entrar
sudo apt install -y git make curl
curl -LsSf https://astral.sh/uv/install.sh | sh
source ~/.bashrc
```
✅ `docker run --rm hello-world` imprime *Hello from Docker!*

### macOS

1. Instala **Docker Desktop** (Apple Silicon o Intel según tu Mac):
   https://www.docker.com/products/docker-desktop/ — ábrelo y en **Settings → Resources**
   asigna al menos 6 GB.
2. En la app **Terminal**:
   ```bash
   xcode-select --install                    # trae git y make
   curl -LsSf https://astral.sh/uv/install.sh | sh
   source ~/.zshrc
   ```
✅ `docker compose version` y `make --version` responden.

---

## Etapa 2. Descargar el proyecto

En la terminal (Ubuntu en Windows):

```bash
mkdir -p ~/proyectos && cd ~/proyectos
git clone https://github.com/Yadirtf/AgenteCreaThor.git
cd AgenteCreaThor
```

✅ `ls` muestra `docker-compose.yml`, `Makefile`, `services/`, `whatsapp/` y `docs/`.

Para traer cambios nuevos más adelante: `cd ~/proyectos/AgenteCreaThor && git pull`.

---

## Etapa 3. Configurar el archivo `.env`

El archivo `.env` guarda tus claves. **Nunca se sube a GitHub** (está en `.gitignore`) y cada
integrante tiene el suyo. Créalo a partir del ejemplo:

```bash
cp .env.example .env
nano .env
```
En `nano`: muévete con las flechas, escribe el valor después del `=`, guarda con **Ctrl+O** →
**Enter** y sal con **Ctrl+X**.

> Reglas del `.env`: sin espacios alrededor del `=`, sin comillas, una variable por línea.
> Ejemplo correcto: `TELEGRAM_CHAT_ID=123456789`

| Variable | Qué poner | Si la dejas vacía |
| --- | --- | --- |
| `TOKEN_INTERNO` | Un valor aleatorio: ejecuta `openssl rand -hex 24` y pega el resultado | Funciona, pero no es seguro para uso real |
| `ADMIN_USUARIO` | Usuario del panel administrativo, p. ej. `admin` | «admin» |
| `ADMIN_CLAVE` | Clave larga del panel: `openssl rand -base64 18` | El panel administrativo queda apagado |
| `OPENROUTER_API_KEY` | Tu clave de OpenRouter (3.1) | El chat funciona con botones (modo guiado) |
| `OPENROUTER_MODELO` | `openai/gpt-4o-mini` | Usa ese mismo |
| `NOMBRE_ASESORA` | Nombre con el que se presenta la asesora, p. ej. `Sofía` | «Sofía» |
| `TELEGRAM_TOKEN` | Token de tu bot (3.2) | Los avisos salen solo en los logs |
| `TELEGRAM_CHAT_ID` | Tu número de chat (3.2) | Igual que arriba |
| `SEGUIMIENTO_HORAS` | `48` en uso real; `0.02` (≈1 min) para mostrarlo en la demo | 48 h |
| `WHATSAPP_PERMITIDOS` | Ver 3.3. **No** es el número de la empresa | Atiende a cualquier número |

### 3.1 Clave de OpenRouter (conversación natural)

1. Crea una cuenta en https://openrouter.ai y recarga un saldo pequeño (con 5 USD alcanza para
   muchas conversaciones con `gpt-4o-mini`).
2. Ve a https://openrouter.ai/keys → **Create Key** → copia la clave (empieza por `sk-or-`).
3. Pégala en `.env`: `OPENROUTER_API_KEY=sk-or-...`

El LLM **solo conversa**: el precio lo calcula el motor de reglas, y la agenda y el registro
salen de los microservicios. Si el LLM falla o se acaba el saldo, el chat sigue funcionando en
modo guiado.

### 3.2 Bot de Telegram (avisos al ingeniero)

1. En Telegram busca **@BotFather** → escribe `/newbot` → ponle un nombre y un usuario que
   termine en `bot`. Copia el **token** que te entrega (`123456789:AA...`) en `TELEGRAM_TOKEN`.
2. **Busca tu bot nuevo, ábrelo y pulsa _Iniciar_ (o escribe `/start`)**. Este paso es
   obligatorio: un bot no puede escribirte si tú no le escribiste primero.
3. Escríbele cualquier mensaje, por ejemplo «hola».
4. En el navegador abre (reemplaza el token):
   `https://api.telegram.org/bot<TU_TOKEN>/getUpdates`
   Busca `"chat":{"id":123456789` y copia ese número en `TELEGRAM_CHAT_ID`.
   Si sale `"result":[]`, repite los pasos 2 y 3 y recarga la página.

La verificación se hace en la etapa 4 con `make probar-telegram`.

### 3.3 `WHATSAPP_PERMITIDOS` (opcional)

Es la lista de **clientes** a los que el asistente responde por WhatsApp, **no** el número de la
empresa (ese se vincula con el QR en la etapa 6).
- **Vacía** (`WHATSAPP_PERMITIDOS=`): responde a cualquiera. Úsalo para la demo.
- Con números (con indicativo, sin `+`, separados por coma): solo a ellos. Ejemplo:
  `WHATSAPP_PERMITIDOS=573001112233,573104445566`

✅ `cat .env` muestra tus valores (no lo compartas: tiene tus claves).

---

## Etapa 4. Levantar el sistema

Con Docker Desktop abierto, desde la carpeta del proyecto:

```bash
make up          # construye y levanta los contenedores (5–10 min la primera vez)
make escalar     # segunda instancia de notificaciones (para la demo de rebalanceo)
```
Sin make: `docker compose up -d --build` y
`docker compose up -d --no-recreate --scale notificaciones=2`.

Espera 1–2 minutos (Kafka tarda en arrancar) y revisa:

```bash
make estado
```
✅ Todos dicen `Up` y la mayoría `(healthy)`, con **2** contenedores de notificaciones.
`kafka-init` no aparece en la lista: es normal, solo crea los tópicos y termina.

Prueba Telegram (si lo configuraste):
```bash
make probar-telegram
```
✅ Imprime `✓ Mensaje de prueba enviado` y llega el mensaje a Telegram. Si falla, el mensaje
dice la causa exacta; la más común es «chat not found»: falta pulsar **Iniciar** en el bot
(paso 3.2.2).

> Después de **editar el `.env`**, aplica los cambios con `docker compose up -d` (y
> `make escalar` otra vez si quieres las 2 instancias).

---

## Etapa 5. Abrir y probar

| Qué | Dónde | ✅ Qué deberías ver |
| --- | --- | --- |
| Sitio + chat | http://localhost:8080 | La página de CreaThor; botón «Hablar con una asesora» |
| Panel administrativo | http://localhost:8080/admin.html | Pide usuario y clave (`ADMIN_USUARIO` / `ADMIN_CLAVE` de `.env`). Mapa de microservicios en verde con flechas animadas, clientes, citas y botón «Enviar prueba» de Telegram |
| Panel de estado | http://localhost:8080/panel.html | Servicios en verde, lag de Kafka, «Chat del sitio: Conversación natural con LLM» y «Avisos: telegram · ok» |
| Kafka UI | http://localhost:8090 | Tópico `ventas.eventos` con 3 particiones |
| Salud del gateway | http://localhost:8080/health | `{"estado":"ok","chat":"llm"}` (o `guiado` sin clave) |

**Prueba completa en el chat:**
1. Abre el chat y cuenta tu caso, por ejemplo: «tengo un hotel y quiero manejar las reservas,
   seríamos 4 personas, sin pagos en línea».
2. Cuando te pida autorización de datos, acepta y da un nombre y un teléfono.
3. Recibirás el **rango de precio** calculado por el motor de reglas, con su explicación.
4. Acepta agendar y elige un horario.
5. Revisa Telegram: llegan el aviso de cotización, el **PDF** y el de la cita.

Ver lo que pasa por dentro:
```bash
make logs          # avisos, eventos y el mismo correlation_id en todos los servicios
```

Herramientas de consola (instala dependencias una vez con `make instalar`):
```bash
make instalar
make cliente        # cliente gRPC del catálogo (unary + streaming)
make simular N=20   # publica 20 eventos en Kafka; míralos en Kafka UI y en el panel
```

---

## Etapa 6. WhatsApp con el número secundario (opcional)

El asistente atiende por WhatsApp con la **misma conversación** del sitio. Usa un **número
secundario**: la conexión es tipo WhatsApp Web (no oficial) y Meta podría bloquear el número.

1. En el teléfono del número secundario instala **WhatsApp** o **WhatsApp Business** y actívalo.
2. Con el sistema arriba (etapa 4), ejecuta:
   ```bash
   make whatsapp
   ```
3. Abre **http://localhost:8091** en el navegador del computador.
4. En el teléfono del número secundario: WhatsApp → ⋮ o ⚙️ → **Dispositivos vinculados** →
   **Vincular un dispositivo** → escanea el QR de la página.
   El QR se renueva cada pocos segundos; si vence, la página muestra uno nuevo sola.
5. ✅ La página dice **«WhatsApp conectado»**. (Si en los logs ves `Conexión cerrada (515)` justo
   después de escanear, es normal: WhatsApp reconecta y enseguida dice «conectado».)
6. Desde **otro** teléfono escríbele «hola» al número secundario.
   ✅ Aparece «escribiendo…» y luego la respuesta. El cliente queda en el CRM con su número.

| Comando | Para qué |
| --- | --- |
| `make whatsapp-logs` | Ver qué pasa (también muestra el QR en la terminal) |
| `make whatsapp` | Aplicar cambios del `.env` (no pide QR de nuevo) |
| `make whatsapp-desvincular` | Borrar la sesión para vincular otro número |
| `docker compose --profile whatsapp stop whatsapp` | Apagar solo el canal |

La sesión queda guardada: tras apagar y volver a encender, `make whatsapp` reconecta sin QR.

---

## Etapa 7. Demo de tolerancia a fallos

Con el panel abierto (http://localhost:8080/panel.html):

| Comando | Qué pasa |
| --- | --- |
| `./chaos/caer.sh catalogo` y vuelve a cotizar | Cotiza con la caché y lo indica; circuit breaker abierto |
| `./chaos/caer.sh notificaciones` + `make simular N=20` | El lag de Kafka sube; nada se pierde |
| `./chaos/restaurar.sh` | El lag baja a 0 sin avisos duplicados |
| `./chaos/caer.sh notificaciones-1` | La otra instancia toma las 3 particiones (rebalanceo; requiere `make escalar`) |
| `./chaos/caer.sh agenda` y se intenta agendar | La asistente pide un horario y escala al ingeniero |
| `./chaos/caer.sh crm` | La conversación sigue; el lead entra a una cola y se registra al volver |

Después de cada escenario: `./chaos/restaurar.sh` (y `make escalar` si quieres de nuevo 2
instancias). Tras restaurar el catálogo, espera ~20 s a que el panel vuelva a verde.
Guion minuto a minuto: [`demo.md`](demo.md).

---

## Etapa 8. Pruebas automáticas

```bash
make instalar      # una vez: dependencias exactas desde uv.lock
make test          # pruebas unitarias (~5 s)
make integracion   # PostgreSQL y Kafka reales con testcontainers (~1 min, requiere Docker)
make lint tipos    # estilo, reglas de seguridad y tipos estrictos
make cobertura     # pruebas con reporte de cobertura
```
✅ `make test` termina en `passed` sin `failed`.

---

## Etapa 9. Apagar

```bash
make down                  # detiene todo y conserva los datos (leads, citas, sesión de WhatsApp)
docker compose down -v     # detiene y BORRA los datos (empezar de cero; WhatsApp pedirá QR)
```
Para volver a encender: abre Docker Desktop, entra a la carpeta y `make up` (+ `make escalar` y
`make whatsapp` si los usas).

---

## Etapa 10. Problemas comunes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `Cannot connect to the Docker daemon` | Docker no está corriendo | Abre Docker Desktop (Windows/macOS) o `sudo systemctl start docker` (Linux) |
| `docker: command not found` dentro de Ubuntu | Falta la integración WSL | Docker Desktop → Settings → Resources → WSL integration → Ubuntu |
| `permission denied ... docker.sock` (Linux) | Tu usuario no está en el grupo docker | `sudo usermod -aG docker $USER` y vuelve a iniciar sesión |
| `port is already allocated` (8080, 8090, 8091, 5005x, 9094) | Otro programa usa el puerto | Ciérralo, o cambia el número de la izquierda en `docker-compose.yml` (p. ej. `"8081:8080"`) |
| Un servicio queda `unhealthy` o reiniciando | Kafka aún arranca o falta RAM | Espera 1 min; `docker compose logs <servicio>`; sube la memoria de Docker |
| `make: command not found` | Falta make | `sudo apt install make` (Ubuntu) o `xcode-select --install` (macOS) |
| `bad interpreter: /bin/bash^M` | Proyecto clonado desde Windows | Clona dentro de Ubuntu (etapa 2) |
| `Permission denied` al correr `./chaos/caer.sh` | Sin permiso de ejecución | `chmod +x chaos/*.sh` |
| El chat responde con botones aunque puse la clave | No se recreó el gateway o la clave no tiene saldo | `docker compose up -d`; luego `docker compose logs gateway \| grep -i llm` |
| `make probar-telegram`: «chat not found» | No pulsaste **Iniciar** en el bot o el chat_id está mal | Paso 3.2.2 y 3.2.4; luego repite |
| `make probar-telegram`: «TELEGRAM_TOKEN es inválido» | Token mal copiado | Cópialo de nuevo de @BotFather y `docker compose up -d` |
| `make probar-telegram`: «sin conexión» | Sin internet, VPN o firewall | Revisa la red del equipo |
| WhatsApp no responde y el log dice «mensaje ignorado» | El número no está en `WHATSAPP_PERMITIDOS` | Deja la variable vacía (o agrega el número) y `make whatsapp` |
| No aparece el QR de WhatsApp | Sin internet o el contenedor no arrancó | `make whatsapp-logs` |
| WhatsApp se desvinculó solo | Cerraste la sesión desde el teléfono | Abre http://localhost:8091 y escanea el QR nuevo |
| El panel sigue en rojo tras restaurar | Reconexión gRPC con espera | Espera 15–20 s y recarga |
| Cambié el `.env` y no se nota | Los contenedores leen el `.env` al crearse | `docker compose up -d` (y `make whatsapp` para WhatsApp) |

Para ver qué pasa en un servicio concreto: `docker compose logs -f gateway` (o `cotizador`,
`crm`, `agenda`, `notificaciones`, `catalogo`).

---

## Anexo. Hermes (alternativa)

El canal de WhatsApp de la etapa 6 ya cubre la conversación por WhatsApp. Si además quieres usar
Hermes Agent con las mismas herramientas (por MCP en http://localhost:8080/mcp/), sigue
[`hermes/README.md`](../hermes/README.md).
