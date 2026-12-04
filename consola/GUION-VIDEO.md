# Guion del video: Hermes Agent por consola + sistema agéntico CreaThor (~10 min)

Curso: Sistemas Expertos. Todo se graba en la **terminal** (Ubuntu/WSL). Sube la letra de la
terminal (Ctrl + `+`) para que se lea en YouTube. Antes de grabar: ten a mano la API key de
OpenRouter y, si quieres un video limpio, borra instalaciones previas
(`rm -rf ~/.hermes ~/AgenteCreaThor ~/creathor-datos`).

Consejo: graba por escenas; si algo falla, repites solo esa escena.

---

## Escena 1 · Presentación (0:00–0:45)

**Pantalla:** terminal vacía.

**Decir:** "Somos [nombre 1] y [nombre 2], del curso Sistemas Expertos. Vamos a instalar Hermes
Agent, el agente de consola de Nous Research, y a crear con él un sistema agéntico: Sofía, una
asesora comercial de CreaThor que atiende clientes, cotiza con nuestro sistema experto basado en
reglas y agenda reuniones. Todo desde la consola."

## Escena 2 · Requisitos e instalación de Hermes (0:45–2:30)

**Escribir:**
```bash
sudo apt update && sudo apt install -y git curl
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
source ~/.bashrc
hermes --version
```

**Decir mientras instala:** "El instalador oficial descarga su propio Python y uv, clona Hermes y
crea la carpeta ~/.hermes, donde vive su configuración, su memoria, sus skills y sus sesiones.
Hermes es un agente que usa herramientas: terminal, archivos, web, memoria persistente, skills y
servidores MCP, y funciona con muchos proveedores de modelos."

## Escena 3 · Configurar el modelo (2:30–3:30)

**Escribir:**
```bash
hermes setup model
```
(Elegir OpenRouter, pegar la key **sin mostrarla**: pausa o difumina ese momento.)
```bash
hermes config set model.provider openrouter
hermes config set model.default openai/gpt-4o-mini
hermes chat -Q -q "Responde solo: Hermes listo"
hermes doctor
```

**Decir:** "Usamos OpenRouter con un modelo económico. Con `chat -q` comprobamos que el agente
responde y con `doctor` que la instalación está sana."

## Escena 4 · El sistema experto (3:30–5:00)

**Escribir:**
```bash
curl -LsSf https://astral.sh/uv/install.sh | sh && source ~/.bashrc
git clone https://github.com/Yadirtf/AgenteCreaThor.git ~/AgenteCreaThor
cd ~/AgenteCreaThor
uv sync --package creathor-consola
head -30 services/cotizador/src/cotizador/conocimiento/reglas_precio.yaml
.venv/bin/creathor-experto cotizar app-android --usuarios 600 --integraciones 3 --pagos --urgente
```

**Decir:** "Esta es nuestra base de conocimiento: reglas SI-ENTONCES en YAML. Nuestro motor de
inferencia hace encadenamiento hacia adelante. Miren la traza: P01, P03 y P05 suman recargos;
eso crea el hecho 'complejidad alta' con la regla P20, que dispara P21 y P22, y el sistema concluye
que requiere revisión humana. Este es el módulo de explicación: cada precio dice por qué."

## Escena 5 · Crear el agente en Hermes (5:00–6:30)

**Escribir:**
```bash
hermes profile create creathor --clone
cp consola/hermes/SOUL.md ~/.hermes/profiles/creathor/SOUL.md
cp -r consola/hermes/skills/creathor-asesor ~/.hermes/profiles/creathor/skills/
cat consola/hermes/skills/creathor-asesor/SKILL.md | head -40
creathor mcp add creathor --command "$PWD/.venv/bin/creathor-mcp"   # ejecútalo dentro de la carpeta del repo
creathor mcp test creathor
```
(Presionar Enter cuando pregunte `Enable all 6 tools?`.)

**Decir:** "Creamos un perfil aislado llamado creathor. Le damos personalidad con SOUL.md y una
skill con el procedimiento de venta. Luego conectamos el sistema experto como servidor MCP: Hermes
descubre 6 herramientas: listar servicios, cotizar, calificar cliente, ver disponibilidad, agendar
y ver citas. El LLM conversa, pero el precio siempre lo calcula el motor de reglas."

## Escena 6 · Ejecutar el sistema agéntico (6:30–9:00)

**Escribir:**
```bash
creathor chat -s creathor-asesor
```
Luego, como cliente (un mensaje a la vez, espera la respuesta):

1. `Hola, soy Ana, tengo una ferretería en Mocoa y quiero que mis clientes hagan pedidos a domicilio desde el celular`
2. `Unos 150 clientes, quiero que paguen en línea, una sola sede, en español. No es urgente`
3. `Mi presupuesto es de unos 6 millones y yo soy la dueña. ¿Por qué cuesta eso?`
4. `Sí, quiero una reunión. Mi WhatsApp es 300 123 4567`
5. (Elegir uno de los horarios que ofrezca) `El primero`

**Decir mientras responde:** "Fíjense en las llamadas a herramientas: busca en el catálogo, llama
`cotizar` del sistema experto y explica cada regla aplicada; califica al cliente y agenda en un
horario real. Si el cliente pide algo urgente y complejo, la regla P22 obliga a revisión humana."

Salir con `/exit`.

## Escena 7 · Evidencias y cierre (9:00–10:00)

**Escribir:**
```bash
ls ~/creathor-datos/cotizaciones/
cat ~/creathor-datos/cotizaciones/$(ls ~/creathor-datos/cotizaciones | tail -1)
.venv/bin/creathor-experto citas
```

**Decir:** "El agente dejó la cotización en Markdown con su explicación y la cita guardada en la
agenda. Resumen: instalamos Hermes por consola, creamos un perfil con personalidad y skill,
conectamos nuestro sistema experto por MCP y lo ejecutamos atendiendo a un cliente real. El LLM
pone la conversación; las reglas ponen el conocimiento y la explicación. Gracias."

---

## Lista de chequeo antes de subir

- [ ] Se ve la instalación completa de Hermes (escena 2).
- [ ] No se ve la API key.
- [ ] Se ve la traza de reglas (escena 4) y una cotización hecha por el agente (escena 6).
- [ ] Nombres de los dos integrantes en el video o en la descripción de YouTube.
- [ ] Video en YouTube como "No listado" o público; enviar link + nombres al grupo.
