"""Lista blanca de servicios que la autocuración puede reiniciar (sin I/O).

El operador es el único servicio con acceso al socket de Docker; esta lista es la frontera
de seguridad: nunca toca nada fuera de ella.
"""

from dataclasses import dataclass

# No incluye gateway, el propio operador, postgres ni kafka: reiniciarlos en caliente es
# demasiado riesgoso; si su proceso termina, ya los levanta ``restart: unless-stopped``.
AUTOCURABLES = frozenset(
    {"catalogo", "cotizador", "crm", "crm-consumidor", "agenda", "notificaciones", "redis"}
)


@dataclass(frozen=True, slots=True)
class Replica:
    id: str
    nombre: str
    estado: str  # running, exited, restarting...
    salud: str  # healthy, unhealthy, starting o "" si no tiene healthcheck
