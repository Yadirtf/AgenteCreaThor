"""Lista blanca de lo que el panel admin puede hacer con Docker (sin I/O).

El operador es el único servicio con acceso al socket de Docker; esta política es la
frontera de seguridad: nada fuera de ella se ejecuta, aunque el token sea válido.
"""

from dataclasses import dataclass
from enum import StrEnum


class Accion(StrEnum):
    REINICIAR = "reiniciar"
    DETENER = "detener"
    INICIAR = "iniciar"
    CONGELAR = "congelar"  # SIGSTOP: simula un servicio colgado para demostrar la autocuración


# Servicios que se pueden reiniciar, detener o iniciar. No incluye gateway (sirve el panel),
# operador (a sí mismo), postgres ni kafka (detenerlos desde la web es demasiado riesgoso).
GESTIONABLES = frozenset(
    {"catalogo", "cotizador", "crm", "crm-consumidor", "agenda", "notificaciones", "redis"}
)

# Consumidores de Kafka escalables. Máximo 3 = número de particiones de ventas.eventos:
# una réplica más quedaría ociosa sin partición asignada.
ESCALABLES: dict[str, int] = {"notificaciones": 3, "crm-consumidor": 3}

# Servicios cuyo estado se muestra en el panel (gestionables + infraestructura).
VISIBLES = GESTIONABLES | {"gateway", "kafka", "postgres", "operador", "kafka-ui", "whatsapp"}


class AccionNoPermitida(PermissionError):
    pass


class ServicioNoEncontrado(LookupError):
    pass


@dataclass(frozen=True, slots=True)
class Replica:
    id: str
    nombre: str
    numero: int
    estado: str  # running, exited, restarting...
    salud: str  # healthy, unhealthy, starting o "" si no tiene healthcheck
    detalle: str  # p. ej. "Up 3 minutes (healthy)"


def validar_accion(servicio: str, accion: str) -> Accion:
    if servicio not in GESTIONABLES:
        raise AccionNoPermitida(f"«{servicio}» no se gestiona desde el panel")
    try:
        return Accion(accion)
    except ValueError as error:
        raise AccionNoPermitida(f"Acción desconocida: {accion}") from error


def validar_escala(servicio: str, replicas: int) -> int:
    maximo = ESCALABLES.get(servicio)
    if maximo is None:
        raise AccionNoPermitida(f"«{servicio}» no es escalable desde el panel")
    if not 1 <= replicas <= maximo:
        raise AccionNoPermitida(f"Réplicas de {servicio}: entre 1 y {maximo}")
    return replicas
