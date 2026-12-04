# CreaThor por consola con Hermes Agent

Sistema agéntico **100 % por terminal**: [Hermes Agent](https://hermes-agent.nousresearch.com/docs)
(agente de consola de Nous Research) atiende a un cliente como **Sofía, asesora de CreaThor**, y usa
el **sistema experto del repo** como herramientas MCP:

```
Cliente (terminal) ──► Hermes Agent (LLM: conversa y decide qué herramienta usar)
                           │  MCP por stdio
                           ▼
                 creathor-mcp (este paquete)
                   ├─ listar_servicios ─► services/catalogo/.../servicios.yaml
                   ├─ cotizar ──────────► motor_inferencia + reglas_precio.yaml  (encadenamiento hacia adelante + traza)
                   ├─ calificar_cliente ► motor_inferencia + reglas_calificacion.yaml
                   ├─ ver_disponibilidad / agendar_reunion / ver_citas ─► SQLite (~/creathor-datos/agenda.db)
                   └─ cotización en Markdown ─► ~/creathor-datos/cotizaciones/COT-*.md
```

El LLM **conversa**; el **motor de reglas decide el precio** (Hermes nunca calcula precios). No
necesita Docker, Kafka ni PostgreSQL: es la versión ligera del ingeniero, por consola.

Contenido de la carpeta:

| Ruta | Qué es |
|---|---|
| `src/creathor_consola/servidor_mcp.py` | Servidor MCP (stdio) con 6 herramientas |
| `src/creathor_consola/cli.py` | `creathor-experto`: el sistema experto sin LLM |
| `hermes/SOUL.md` | Personalidad de Sofía para el perfil `creathor` |
| `hermes/skills/creathor-asesor/SKILL.md` | Skill: flujo de venta de saludo a reunión |
| `GUION-VIDEO.md` | Guion del video (~10 min) |

---

## Guía de instalación paso a paso (Linux o Windows con WSL2)

Probado con Hermes Agent v0.23.6 en Ubuntu. Todos los comandos se escriben en la terminal.

### 0. Solo Windows: abrir Ubuntu en WSL2

En PowerShell como administrador (una sola vez, luego reinicia):

```powershell
wsl --install -d Ubuntu
```

Abre **Ubuntu** desde el menú Inicio. Todo lo demás se hace dentro de Ubuntu.

### 1. Requisitos (git y curl)

```bash
sudo apt update && sudo apt install -y git curl
```

### 2. Instalar Hermes Agent

```bash
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
source ~/.bashrc          # recarga el PATH (~/.local/bin)
hermes --version          # debe mostrar "Hermes Agent v0.2x.x"
```

El instalador descarga su propio `uv` y Python, clona Hermes en `~/.hermes/hermes-agent` y crea
`~/.hermes/` (config.yaml, .env, skills, memories, sessions).

### 3. Configurar el modelo (OpenRouter)

```bash
hermes setup model
```

Elige **OpenRouter**, pega tu API key (`sk-or-...`, la misma `OPENROUTER_API_KEY` del proyecto) y
elige un modelo económico con buen uso de herramientas (p. ej. `openai/gpt-4o-mini`).
Alternativa sin asistente: `hermes auth add openrouter --api-key sk-or-...`.

**Importante:** si el asistente se cancela después de guardar la key, Hermes se queda con su modelo
por defecto (`anthropic/claude-opus-4.6`, muy caro) y responde `HTTP 402: Prompt tokens limit
exceeded`. Fija un modelo económico por consola:

```bash
hermes config set model.provider openrouter
hermes config set model.default openai/gpt-4o-mini
hermes config get model.default
```

Hazlo **antes** del paso 5 para que el perfil `creathor` copie este modelo.

Prueba rápida y diagnóstico:

```bash
hermes chat -Q -q "Responde solo: Hermes listo"
hermes doctor
```

### 4. Descargar CreaThor e instalar el sistema experto

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh && source ~/.bashrc   # uv, si no lo tienes
git clone https://github.com/Yadirtf/AgenteCreaThor.git ~/AgenteCreaThor
cd ~/AgenteCreaThor
uv sync --package creathor-consola
```

Prueba el sistema experto **sin LLM** (así se ve que las reglas funcionan solas):

```bash
.venv/bin/creathor-experto servicios domicilios celular
.venv/bin/creathor-experto cotizar app-android --usuarios 150 --pagos
.venv/bin/creathor-experto cotizar app-android --usuarios 600 --integraciones 3 --pagos --urgente
.venv/bin/creathor-experto calificar 5000000 --urgente --decisor
```

La segunda cotización muestra el **encadenamiento hacia adelante**: P01, P03 y P05 suben el
recargo, eso dispara P20 (complejidad alta), que dispara P21 y P22 (revisión humana).

### 5. Crear el agente: perfil `creathor` de Hermes

Un perfil es una instancia aislada de Hermes (su propia config, personalidad, skills y memoria).
`--clone` copia el modelo y la API key que configuraste en el paso 3, y crea el comando `creathor`.

```bash
hermes profile create creathor --clone
cp consola/hermes/SOUL.md ~/.hermes/profiles/creathor/SOUL.md
cp -r consola/hermes/skills/creathor-asesor ~/.hermes/profiles/creathor/skills/
```

### 6. Conectar el sistema experto como servidor MCP

```bash
creathor mcp add creathor --command "$PWD/.venv/bin/creathor-mcp"   # ejecútalo dentro de la carpeta del repo
```

Hermes se conecta, muestra las 6 herramientas y pregunta `Enable all 6 tools? [Y/n/select]`:
presiona **Enter**. Verifica:

```bash
creathor mcp list
creathor mcp test creathor        # ✓ Connected · ✓ Tools discovered: 6
creathor skills list | grep creathor-asesor
```

(`creathor` es igual a `hermes -p creathor`.)

### 7. Ejecutar el sistema agéntico

```bash
creathor chat -s creathor-asesor
```

Escribe como si fueras un cliente (ver el guion). Para salir: `/exit` o `Ctrl+D`.
Modo de un solo disparo (útil para scripts):

```bash
creathor chat -Q -s creathor-asesor -q "Hola, tengo una ferretería en Mocoa y quiero una app para pedidos a domicilio con pago en línea, unos 150 clientes. ¿Cuánto cuesta?"
```

### 8. Ver los resultados en disco

```bash
ls ~/creathor-datos/cotizaciones/
cat ~/creathor-datos/cotizaciones/COT-*.md | tail -25
.venv/bin/creathor-experto citas
```

---

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `hermes: command not found` | `source ~/.bashrc` o abre otra terminal |
| `missing executable .../creathor-mcp` | La ruta no coincide con tu carpeta: `creathor mcp remove creathor` y repite el `mcp add` dentro de la carpeta del repo |
| `mcp test` falla | Corre `uv sync --package creathor-consola` y revisa que exista `~/AgenteCreaThor/.venv/bin/creathor-mcp` |
| El agente no usa las herramientas | Abre el chat con `-s creathor-asesor`; dentro del chat `/reload mcp` |
| Error 401 del modelo | Revisa la key: `creathor setup model` |
| Error 402 `Prompt tokens limit exceeded` | Modelo caro o sin saldo: `creathor config set model.default openai/gpt-4o-mini`; si sigue, carga saldo en openrouter.ai/settings/credits |
| Quiero ver todos los servicios del YAML | `creathor mcp add creathor --command ... --env CREATHOR_SERVICIOS=*` |
| Empezar la agenda en limpio | `rm ~/creathor-datos/agenda.db` |

## Pruebas

```bash
uv run pytest consola -q
```

## Qué se verificó

En un Linux limpio se instaló Hermes v0.23.6 con el comando oficial, se creó el perfil, se agregó
el servidor MCP (`✓ Connected`, 6 herramientas) y se ejecutó `chat -Q` contra un modelo de prueba
que invoca `mcp__creathor__cotizar`: Hermes llamó la herramienta, el motor aplicó las reglas y se
generó el archivo `COT-*.md`. La conversación con un LLM real (OpenRouter) se hace con tu API key.

Hermes carga las herramientas MCP en su catálogo diferido: el modelo las encuentra con
`tool_search` y las ejecuta con `tool_call`. Por eso en pantalla verás esas dos llamadas antes de
`mcp__creathor__cotizar`; es normal.
