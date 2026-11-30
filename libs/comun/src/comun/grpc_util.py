"""Helpers gRPC: propagación del correlation_id en la metadata."""

from collections.abc import Callable
from typing import Any

import grpc

from comun import correlacion


def metadata_salida() -> tuple[tuple[str, str], ...]:
    """Metadata para llamadas salientes: propaga el correlation_id actual."""
    return ((correlacion.CABECERA, correlacion.obtener()),)


class InterceptorCorrelacion(grpc.ServerInterceptor):
    """Lee el correlation_id de la metadata entrante y lo fija en el contexto."""

    def intercept_service(
        self,
        continuacion: Callable[[Any], Any],
        detalles: Any,
    ) -> Any:
        metadata = dict(detalles.invocation_metadata or ())
        correlacion.establecer(metadata.get(correlacion.CABECERA))
        return continuacion(detalles)
