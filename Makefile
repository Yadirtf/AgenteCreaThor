.DEFAULT_GOAL := ayuda
.PHONY: ayuda instalar lint formato tipos test cobertura proto up down pull logs estado escalar cliente simular integracion probar-telegram whatsapp whatsapp-logs whatsapp-desvincular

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

PAQUETES := motor_inferencia comun $(notdir $(wildcard services/*/src/*))

tipos: ## Verificación estática de tipos (mypy estricto)
	uv run mypy $(addprefix -p ,$(PAQUETES))

test: ## Pruebas unitarias
	uv run pytest -m "not integracion"

cobertura: ## Pruebas con reporte de cobertura
	uv run pytest -m "not integracion" --cov --cov-report=term-missing

proto: ## Genera los stubs gRPC desde proto/ en libs/contratos
	uv run python -m grpc_tools.protoc -I proto \
		--python_out=libs/contratos/src --pyi_out=libs/contratos/src \
		--grpc_python_out=libs/contratos/src proto/contratos/v1/*.proto

up: ## Levanta todo el sistema con Docker Compose
	docker compose up -d --build

down: ## Detiene el sistema (conserva los datos)
	docker compose down

pull: ## Descarga imágenes con buena conexión, para trabajar luego sin internet
	docker compose pull --ignore-buildable

logs: ## Sigue los logs de los microservicios
	docker compose logs -f catalogo cotizador crm crm-consumidor agenda notificaciones

estado: ## Estado y salud de cada contenedor
	docker compose ps

probar-telegram: ## Verifica TELEGRAM_TOKEN/CHAT_ID y envía un mensaje de prueba
	docker compose exec notificaciones python -m notificaciones.probar_telegram

whatsapp: ## Levanta el canal WhatsApp; escanea el QR en http://localhost:8091
	docker compose --profile whatsapp up -d --build whatsapp

whatsapp-logs: ## Sigue los logs del canal WhatsApp (también muestra el QR)
	docker compose --profile whatsapp logs -f whatsapp

whatsapp-desvincular: ## Borra la sesión de WhatsApp para vincular otro número
	docker compose --profile whatsapp rm -sf whatsapp
	docker volume rm -f creathor-whatsapp-sesion

escalar: ## Dos instancias de notificaciones en el mismo grupo (rebalanceo)
	docker compose up -d --no-recreate --scale notificaciones=2

cliente: ## Cliente de consola gRPC del catálogo (unary + streaming)
	uv run python tools/cliente_catalogo.py
	uv run python tools/cliente_catalogo.py --id hotelos

simular: ## Publica N eventos en Kafka (make simular N=20)
	uv run python tools/simulador_eventos.py --cantidad $(or $(N),20)

integracion: ## Pruebas de integración con PostgreSQL y Kafka reales (requiere Docker)
	uv run pytest -m integracion -p no:warnings
