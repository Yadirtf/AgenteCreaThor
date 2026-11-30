# Cómo contribuir

1. Toma una issue y crea una rama: `feat/<issue>-descripcion-corta`.
2. Commits con [Conventional Commits](https://www.conventionalcommits.org/es/):
   `feat(cotizador): ...`, `fix(crm): ...`, `docs: ...`, `test: ...`, `ci: ...`.
3. Antes de abrir el PR: `make formato lint tipos test`.
4. Abre el PR con la plantilla y `Closes #<issue>`. El CI debe quedar en verde.
5. Si tomas una decisión de arquitectura, agrega un ADR en `docs/adr/`.

## Reglas de código
- Un archivo, una responsabilidad. El dominio no importa nada de infraestructura.
- Nada de secretos en el repositorio: usa `.env` (ignorado) a partir de `.env.example`.
- Toda regla nueva del motor lleva su prueba.
