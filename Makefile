.DEFAULT_GOAL := ayuda
.PHONY: ayuda instalar lint formato tipos test cobertura

ayuda: ## Muestra los comandos disponibles
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

instalar: ## Instala dependencias (requiere uv)
	uv sync --all-packages

lint: ## Revisa estilo y errores comunes
	uv run ruff check .
	uv run ruff format --check .

formato: ## Formatea el código
	uv run ruff check --fix .
	uv run ruff format .

tipos: ## Verificación estática de tipos
	uv run mypy

test: ## Pruebas unitarias
	uv run pytest -m "not integracion"

cobertura: ## Pruebas con reporte de cobertura
	uv run pytest -m "not integracion" --cov --cov-report=term-missing
