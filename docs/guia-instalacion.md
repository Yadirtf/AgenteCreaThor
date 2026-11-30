# Guía de instalación y arranque

Esta guía te lleva desde un equipo vacío hasta el sistema funcionando, con la demo de caos y las
pruebas. Sigue las secciones en orden. Cada paso trae un **✅ cómo saber que salió bien**.

| Tiempo aproximado | |
| --- | --- |
| Instalar requisitos | 20–40 min (una sola vez) |
| Primer `make up` (descarga y construye imágenes) | 5–10 min |
| Arranques siguientes | ~1 min |

## 0. Qué necesitas

| Herramienta | Para qué | ¿Obligatoria? |
| --- | --- | --- |
| **Docker** con Compose v2 | Corre los 12 contenedores | Sí |
| **Git** | Descargar el repositorio | Sí |
| **make** | Atajos (`make up`, `make test`…) | Recomendada (abajo está el comando equivalente sin make) |
| **uv** (trae Python 3.12) | Pruebas, cliente gRPC, simulador de eventos | Solo para desarrollo y la demo de Kafka |

Equipo: 8 GB de RAM como mínimo (16 GB ideal) y ~6 GB libres en disco.

## 1. Instalar los requisitos

Elige tu sistema operativo.

### Windows 10/11 (con WSL2)

En Windows todo se corre **dentro de Ubuntu (WSL2)**, no en PowerShell. Así funcionan `make` y
los scripts `.sh`.

1. Abre **PowerShell como administrador** y ejecuta:
   ```powershell
   wsl --install -d Ubuntu
   ```
   Reinicia el equipo. Al volver, se abre Ubuntu y te pide un usuario y contraseña (son solo para
   Linux; anótalos).
   ✅ `wsl -l -v` en PowerShell muestra `Ubuntu` con `VERSION 2`.
2. Instala **Docker Desktop**: https://www.docker.com/products/docker-desktop/
   - Durante la instalación deja marcado *Use WSL 2 based engine*.
   - Abre Docker Desktop → **Settings → Resources → WSL integration** → activa **Ubuntu** →
     *Apply & restart*.
   - En **Settings → Resources** asigna al menos 6 GB de memoria si la opción aparece.
3. Abre la terminal de **Ubuntu** (menú inicio → Ubuntu) y ejecuta:
   ```bash
   sudo apt update && sudo apt install -y git make curl
   curl -LsSf https://astral.sh/uv/install.sh | sh
   source ~/.bashrc
   ```
   ✅ `docker --version`, `docker compose version`, `git --version`, `make --version` y
   `uv --version` responden sin error dentro de Ubuntu.

> Importante: clona el proyecto **dentro de Ubuntu** (por ejemplo en `~/proyectos`), no en
> `C:\Users\...`. Desde `/mnt/c/` todo va mucho más lento y los scripts pueden fallar.
> Para abrirlo en VS Code: `code .` desde Ubuntu (con la extensión *WSL*).

### Linux (Ubuntu/Debian)

```bash
# Docker Engine + Compose (script oficial)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER     # para usar docker sin sudo
newgrp docker                      # o cierra sesión y vuelve a entrar

sudo apt install -y git make
curl -LsSf https://astral.sh/uv/install.sh | sh
source ~/.bashrc
```
✅ `docker run --rm hello-world` imprime *Hello from Docker!*.

### macOS

1. Instala **Docker Desktop** (elige Apple Silicon o Intel): https://www.docker.com/products/docker-desktop/
   y ábrelo una vez para que arranque. En **Settings → Resources** asigna al menos 6 GB.
2. En Terminal:
   ```bash
   xcode-select --install            # trae git y make
   curl -LsSf https://astral.sh/uv/install.sh | sh
   source ~/.zshrc
   ```
✅ `docker compose version` y `make --version` responden.

## 2. Descargar el proyecto

```bash
mkdir -p ~/proyectos && cd ~/proyectos
git clone https://github.com/Yadirtf/AgenteCreaThor.git
cd AgenteCreaThor
```
✅ `ls` muestra `docker-compose.yml`, `Makefile`, `services/`, `libs/`.

## 3. Configurar el archivo `.env`

```bash
cp .env.example .env
```

Abre `.env` (con `nano .env` o en VS Code) y ajusta:

| Variable | Qué poner | Si la dejas igual |
| --- | --- | --- |
| `TOKEN_INTERNO` | Un valor aleatorio: genera uno con `openssl rand -hex 24` | Funciona, pero no es seguro para uso real |
| `TELEGRAM_TOKEN` / `TELEGRAM_CHAT_ID` | Ver «Avisos por Telegram» abajo | Los avisos y PDF salen en los logs |
| `SEGUIMIENTO_HORAS` | `48` en uso real; `0.02` (≈72 s) para mostrarlo en la demo | 48 h |
| `OPENROUTER_API_KEY` | Tu clave de https://openrouter.ai/keys (con saldo) | El chat funciona en modo guiado por botones |
| `OPENROUTER_MODELO` | `openai/gpt-4o-mini` (económico y bueno con herramientas) | Ese mismo |
| `NOMBRE_ASESORA` | Nombre con el que se presenta la asesora del chat | Sofía |

`.env` nunca se sube a GitHub (está en `.gitignore`).

### Avisos por Telegram (opcional, recomendado para uso real)

1. En Telegram habla con **@BotFather** → `/newbot` → copia el token en `TELEGRAM_TOKEN`.
2. Escríbele cualquier mensaje a tu bot nuevo.
3. Abre en el navegador `https://api.telegram.org/bot<TU_TOKEN>/getUpdates` y copia el número
   de `"chat":{"id": ...}` en `TELEGRAM_CHAT_ID` (solo el número, sin comillas ni espacios).
4. Aplica los cambios y prueba:
   ```bash
   docker compose up -d       # recrea los contenedores que leen .env
   make probar-telegram       # revisa token y chat y envía un mensaje de prueba
   ```
   ✅ Imprime `✓ Mensaje de prueba enviado` y te llega el mensaje. Si falla, dice la causa exacta
   (token inválido, chat_id incorrecto, no le has escrito al bot, sin internet…). El panel
   (http://localhost:8080/panel.html) también muestra el estado en «Avisos al ingeniero».

### Conversación natural con LLM (recomendado)

Con `OPENROUTER_API_KEY` en `.env` y `docker compose up -d`, el chat conversa con lenguaje
natural. El LLM solo conversa: precios, horarios y registro salen de las herramientas (motor de
reglas, agenda, CRM). Si el LLM falla o se queda sin saldo, esa conversación sigue sola en modo
guiado. ✅ El panel muestra «Chat del sitio: Conversación natural con LLM» y
http://localhost:8080/health responde `"chat":"llm"`.

## 4. Levantar el sistema

```bash
make pull     # opcional: descarga imágenes base (útil antes de ir a un lugar sin internet)
make up       # construye y levanta los 12 contenedores
make escalar  # 2 instancias de notificaciones (necesario para el escenario de rebalanceo)
```
Sin make: `docker compose up -d --build` y `docker compose up -d --no-recreate --scale notificaciones=2`.

Espera 1–2 minutos (Kafka tarda en estar listo) y revisa:

```bash
make estado
```
✅ Todos los servicios dicen `Up ... (healthy)`. `kafka-init` no aparece en la lista: es normal,
solo crea los tópicos y termina.

## 5. Abrir y probar

| Qué | Dónde | ✅ Qué deberías ver |
| --- | --- | --- |
| Sitio + chat del asistente | http://localhost:8080 | El saludo del asistente y botones de servicios |
| Panel de estado | http://localhost:8080/panel.html | Todos los servicios en verde y el lag de Kafka |
| Kafka UI | http://localhost:8090 | Tópico `ventas.eventos` con 3 particiones |
| Salud del gateway | http://localhost:8080/health | `{"estado":"ok"}` |
| Servidor MCP (Hermes) | http://localhost:8080/mcp/ | Lo consume Hermes, no se abre en el navegador |

Prueba completa en el chat:
1. Acepta el consentimiento de datos y da un nombre y contacto.
2. Elige un servicio (por ejemplo, el de hoteles) y responde: pagos en línea, más de 100 usuarios,
   urgente.
3. Verás el **rango de precio** y la **explicación por reglas** (P01, P02, P10, P20…).
4. Agenda una cita.
5. En otra terminal mira los avisos al ingeniero:
   ```bash
   make logs
   ```
   ✅ Aparecen `AVISO AL INGENIERO`, `documento generado` (el PDF de la cotización) y el mismo
   `correlation_id` en todos los servicios. Sin Telegram, el PDF queda dentro del contenedor:
   ```bash
   docker compose exec notificaciones ls /tmp/cotizaciones
   docker compose cp notificaciones:/tmp/cotizaciones/. ./cotizaciones   # copiarlos a tu equipo
   ```

Cliente gRPC de consola y ráfaga de eventos (requieren `make instalar` una vez):
```bash
make instalar
make cliente        # llamadas unary y server-streaming al catálogo
make simular N=20   # publica 20 eventos en Kafka; míralos en Kafka UI y en el panel
```

## 6. Demo de tolerancia a fallos

Con el panel abierto (http://localhost:8080/panel.html):

| Comando | Qué pasa |
| --- | --- |
| `./chaos/caer.sh catalogo` y vuelve a cotizar | Cotiza con la caché y lo indica; circuit breaker abierto |
| `./chaos/caer.sh notificaciones` + `make simular N=20` | El lag de Kafka sube; nada se pierde |
| `./chaos/restaurar.sh` | El lag baja a 0 sin avisos duplicados |
| `./chaos/caer.sh notificaciones-1` | La otra instancia toma las 3 particiones (rebalanceo) |
| `./chaos/caer.sh agenda` y se intenta agendar | El asistente pide horario y escala al ingeniero |
| `./chaos/caer.sh crm` | La conversación sigue; el lead entra a una cola y se registra al volver |

Después de cada escenario: `./chaos/restaurar.sh`. Tras restaurar el catálogo, espera ~20 s a que
el panel vuelva a verde. Guion minuto a minuto: [`demo.md`](demo.md).

## 7. Pruebas

```bash
make instalar      # una vez: instala dependencias exactas desde uv.lock
make test          # 120 pruebas unitarias (~5 s)
make integracion   # PostgreSQL y Kafka reales con testcontainers (requiere Docker, ~1 min)
make lint tipos    # estilo, seguridad y tipos estrictos
make cobertura     # pruebas con reporte de cobertura
```
✅ `make test` termina con `120 passed`.

## 8. Apagar

```bash
make down                  # detiene todo y conserva los datos (leads, citas)
docker compose down -v     # detiene y BORRA los datos (empezar de cero)
```

## 9. Problemas comunes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `Cannot connect to the Docker daemon` | Docker no está corriendo | Abre Docker Desktop (Windows/macOS) o `sudo systemctl start docker` (Linux) |
| `permission denied ... docker.sock` (Linux) | Tu usuario no está en el grupo docker | `sudo usermod -aG docker $USER` y vuelve a iniciar sesión |
| `docker: command not found` dentro de Ubuntu (Windows) | Falta la integración WSL | Docker Desktop → Settings → Resources → WSL integration → Ubuntu |
| `port is already allocated` (8080, 8090, 5005x, 9094) | Otro programa usa ese puerto | Ciérralo, o cambia el puerto izquierdo en `docker-compose.yml` (p. ej. `"8081:8080"`) |
| Un servicio queda `unhealthy` o reiniciando | Kafka aún arrancando o poca RAM | Espera 1 min; `docker compose logs <servicio>`; sube la memoria de Docker |
| `bad interpreter: /bin/bash^M` al correr `chaos/*.sh` | Se clonó desde Windows con finales de línea CRLF | Clona dentro de Ubuntu (WSL); o `sed -i 's/\r$//' chaos/*.sh` |
| `Permission denied` al correr `./chaos/caer.sh` | Sin permiso de ejecución | `chmod +x chaos/*.sh` |
| `make: command not found` | Falta make | `sudo apt install make` (Linux/WSL) o `xcode-select --install` (macOS) |
| `uv: command not found` | Falta cargar el PATH | `source ~/.bashrc` (o `~/.zshrc`) o abre otra terminal |
| El panel sigue en rojo tras restaurar | Reconexión gRPC con espera | Espera 15–20 s y recarga |
| No llegan mensajes a Telegram | Token o chat_id mal, no le escribiste al bot, o sin internet en Docker | `make probar-telegram` te dice la causa; corrige `.env` y `docker compose up -d` |
| El chat sigue con botones aunque puse la clave | El gateway no se recreó, o la clave no tiene saldo | `docker compose up -d`; mira `docker compose logs gateway \| grep LLM` |
| Cambié `.env` y no se nota | Los contenedores leen `.env` al crearse | `docker compose up -d` (los recrea con los valores nuevos) |

Para ver qué pasa en un servicio concreto: `docker compose logs -f gateway` (o `cotizador`,
`crm`, `agenda`, `notificaciones`, `catalogo`).

## 10. WhatsApp con tu número secundario (opcional)

El asistente atiende por WhatsApp con la misma conversación del sitio (LLM + motor de reglas).
Usa un **número secundario**: la conexión es de tipo WhatsApp Web (no oficial) y Meta podría
bloquear el número.

1. En el teléfono del número secundario instala **WhatsApp** o **WhatsApp Business** y
   actívalo normalmente.
2. (Opcional) `WHATSAPP_PERMITIDOS` en `.env` **no** es el número de la empresa: es la lista de
   clientes a los que el asistente responde. Vacía (`WHATSAPP_PERMITIDOS=`) atiende a todos.
   Si quieres limitarlo mientras pruebas, pon los números con indicativo y sin `+`, separados
   por coma: `WHATSAPP_PERMITIDOS=573118711678`.
3. Con el sistema arriba (`make up`), levanta el canal:
   ```bash
   make whatsapp
   ```
4. Abre **http://localhost:8091**. En el teléfono del número secundario ve a WhatsApp →
   **Dispositivos vinculados** → **Vincular un dispositivo** y escanea el QR. El QR se renueva
   solo cada pocos segundos; si vence, la página muestra uno nuevo.
   ✅ La página dice «WhatsApp conectado».
5. Desde **otro** teléfono (uno de la lista permitida), escríbele «hola» al número secundario.
   ✅ Verás «escribiendo…» y luego la respuesta. Las opciones del modo guiado llegan numeradas:
   se responde con el número.

Comandos útiles:

| Comando | Para qué |
| --- | --- |
| `make whatsapp-logs` | Ver qué pasa (y el QR en la terminal) |
| `make whatsapp-desvincular` | Borrar la sesión para vincular otro número |
| `docker compose --profile whatsapp stop whatsapp` | Apagar solo el canal |

La sesión queda guardada en un volumen de Docker: después de `make down` y `make up` vuelve a
conectarse sin QR (ejecuta `make whatsapp` otra vez). Si cierras la sesión desde el teléfono,
la página mostrará un QR nuevo.

| Problema | Solución |
| --- | --- |
| No aparece el QR | `make whatsapp-logs`; revisa que el equipo tenga internet |
| No responde y el log dice «mensaje ignorado» | Deja `WHATSAPP_PERMITIDOS=` vacío (o agrega ese número) y ejecuta `make whatsapp` |
| `Conexión cerrada (515)` justo después de escanear | Normal: WhatsApp pide reconectar tras vincular; enseguida dice «WhatsApp conectado» |
| «Uy, se me fue la señal…» | El gateway no respondió: `make estado` y `docker compose logs gateway` |

## 11. Hermes (alternativa)

El canal anterior ya cubre WhatsApp. Si además quieres usar Hermes Agent con las mismas
herramientas, sigue [`hermes/README.md`](../hermes/README.md).
