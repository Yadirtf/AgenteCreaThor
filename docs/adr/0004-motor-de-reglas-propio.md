# 0004. Motor de inferencia propio; el LLM conversa, las reglas deciden

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
Para Sistemas Expertos el sistema debe tener base de conocimiento, motor de inferencia y módulo
de explicación. En el uso real, un precio inventado por un LLM es un riesgo comercial.

## Decisión
Motor propio en `libs/motor_inferencia` con encadenamiento hacia adelante (ciclo
reconocer → resolver → actuar), resolución de conflictos por prioridad y orden, refracción
(cada regla dispara una vez por inferencia) y traza de explicación. Las reglas viven en YAML
validado con un esquema estricto (`yaml.safe_load` + pydantic), editable sin tocar código.

El LLM (Hermes) solo traduce la conversación a hechos y la explicación a lenguaje natural.

## Alternativas consideradas
- **`experta` (clon de CLIPS en Python):** sin mantenimiento desde 2020 y depende de `frozendict`
  1.x, que no funciona en Python ≥ 3.10.
- **Dejar que el LLM calcule:** no determinista, no auditable y no se puede probar.
- **`durable_rules`:** potente pero con núcleo en C y sintaxis propia; esconde el algoritmo que
  hay que explicar en la materia.

## Consecuencias
- (+) Determinista, explicable («R07: +20 % por pasarela de pagos») y con una prueba por regla.
- (+) Sigue funcionando sin LLM (modo degradado).
- (−) Sin algoritmo Rete: evalúa todas las reglas en cada ciclo (O(reglas × ciclos)). Con decenas
  de reglas es irrelevante; si crecieran a miles, se indexarían condiciones (Rete).
- (−) Solo conjunciones (Y) en las condiciones; la disyunción se expresa con varias reglas.
