# 0006. Monorepo con uv workspace y CI con artefactos de 1 día

- Estado: aceptada
- Fecha: 2026-11-30

## Contexto
Varios servicios Python comparten librerías; el equipo necesita instalar igual en cualquier
máquina, y la cuenta de GitHub tiene límites de almacenamiento de artefactos.

## Decisión
- Monorepo con **uv workspace**: `uv.lock` fija versiones exactas (entorno reproducible).
- Calidad: ruff (estilo + reglas de seguridad tipo bandit), mypy estricto, pytest con cobertura.
- GitHub Actions con permisos mínimos, `concurrency` y artefactos con `retention-days: 1`.
- `pip-audit` sobre el lockfile y Dependabot semanal.
- Conventional commits y trabajo por PR enlazado a issues.

## Alternativas consideradas
- **Poetry / pip-tools:** más lentos; uv instala en segundos en CI.
- **Un repositorio por servicio:** versionado de contratos más difícil para un equipo pequeño.

## Consecuencias
- (+) `make instalar && make test` funciona igual en local y en CI.
- (−) Todos los servicios comparten la misma versión de Python.
