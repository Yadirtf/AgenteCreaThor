"""Mapa de la arquitectura para el diagrama del panel: nodos, posiciones y conexiones.

Las coordenadas están en un lienzo de 1000 × 560. ``salud`` indica de dónde sale el
color del nodo: ``sonda`` (healthcheck gRPC/HTTP/TCP), ``docker`` (estado del contenedor),
``kafka`` (el broker responde), ``avisos`` (diagnóstico de Telegram) o ``siempre``.
"""

from dataclasses import asdict, dataclass
from typing import Any, Literal

Tipo = Literal["entrada", "microservicio", "consumidor", "infra", "externo"]


@dataclass(frozen=True, slots=True)
class Nodo:
    id: str
    nombre: str
    tipo: Tipo
    descripcion: str
    x: int
    y: int
    salud: str = "sonda"


@dataclass(frozen=True, slots=True)
class Conexion:
    de: str
    a: str
    protocolo: Literal["HTTP", "gRPC", "REST", "Kafka", "SQL", "Redis", "HTTPS"]


# fmt: off
NODOS = (
    Nodo("clientes", "Clientes", "externo", "Sitio web, chat y WhatsApp", 95, 300, "siempre"),
    Nodo("gateway", "Gateway", "entrada", "FastAPI: chat, MCP, panel. Degrada si algo cae",
         280, 300, "siempre"),
    Nodo("catalogo", "Catálogo", "microservicio", "gRPC server-streaming de servicios",
         495, 110),
    Nodo("cotizador", "Cotizador", "microservicio",
         "Motor de reglas propio · caché Redis · circuit breaker", 495, 230),
    Nodo("crm", "CRM", "microservicio", "Leads y calificación por reglas (REST)", 495, 370),
    Nodo("agenda", "Agenda", "microservicio", "Citas sin doble reserva (REST)", 495, 500),
    Nodo("kafka", "Kafka", "infra", "ventas.eventos (3 particiones) + DLQ", 720, 300, "kafka"),
    Nodo("redis", "Redis", "infra", "Caché del catálogo e idempotencia de avisos", 720, 110),
    Nodo("postgres", "PostgreSQL", "infra", "Un esquema por servicio", 720, 500),
    Nodo("notificaciones", "Notificaciones", "consumidor",
         "Consumidor Kafka: avisos, PDF y seguimiento 48 h", 905, 200),
    Nodo("crm-consumidor", "CRM consumidor", "consumidor",
         "Consumidor Kafka: actualiza el embudo", 905, 400, "docker"),
    Nodo("telegram", "Telegram", "externo", "Avisos al ingeniero", 905, 60, "avisos"),
)
# fmt: on

CONEXIONES = (
    Conexion("clientes", "gateway", "HTTP"),
    Conexion("gateway", "catalogo", "gRPC"),
    Conexion("gateway", "cotizador", "gRPC"),
    Conexion("gateway", "crm", "REST"),
    Conexion("gateway", "agenda", "REST"),
    Conexion("cotizador", "catalogo", "gRPC"),
    Conexion("cotizador", "redis", "Redis"),
    Conexion("cotizador", "kafka", "Kafka"),
    Conexion("crm", "kafka", "Kafka"),
    Conexion("agenda", "kafka", "Kafka"),
    Conexion("kafka", "notificaciones", "Kafka"),
    Conexion("kafka", "crm-consumidor", "Kafka"),
    Conexion("notificaciones", "redis", "Redis"),
    Conexion("notificaciones", "telegram", "HTTPS"),
    Conexion("catalogo", "postgres", "SQL"),
    Conexion("cotizador", "postgres", "SQL"),
    Conexion("crm", "postgres", "SQL"),
    Conexion("agenda", "postgres", "SQL"),
    Conexion("crm-consumidor", "postgres", "SQL"),
)

# Grupo de consumidores Kafka de cada nodo consumidor (para pintar el lag en la flecha).
GRUPOS_KAFKA = {"notificaciones": "grupo-notificaciones", "crm-consumidor": "grupo-crm"}


def como_dict() -> dict[str, Any]:
    return {
        "nodos": [asdict(n) for n in NODOS],
        "conexiones": [asdict(c) for c in CONEXIONES],
        "grupos_kafka": GRUPOS_KAFKA,
    }
