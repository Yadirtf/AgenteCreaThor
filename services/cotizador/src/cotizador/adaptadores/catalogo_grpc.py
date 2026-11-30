"""Cliente gRPC de ms-catalogo con deadline, reintentos y circuit breaker."""

import logging

import grpc
import pybreaker
from tenacity import (
    retry,
    retry_if_exception,
    stop_after_attempt,
    wait_exponential,
)

from comun.grpc_util import crear_canal, metadata_salida
from contratos.v1 import catalogo_pb2, catalogo_pb2_grpc
from cotizador.dominio import InfoServicio, ServicioDesconocido

log = logging.getLogger(__name__)
DEADLINE_S = 2.0
_REINTENTABLES = {grpc.StatusCode.UNAVAILABLE, grpc.StatusCode.DEADLINE_EXCEEDED}


def _es_reintentable(error: BaseException) -> bool:
    return isinstance(error, grpc.RpcError) and error.code() in _REINTENTABLES


class _RegistroBreaker(pybreaker.CircuitBreakerListener):
    def state_change(self, cb: pybreaker.CircuitBreaker, viejo: object, nuevo: object) -> None:
        log.warning(
            "circuit breaker cambió de estado",
            extra={
                "datos": {"de": getattr(viejo, "name", viejo), "a": getattr(nuevo, "name", nuevo)}
            },
        )


def crear_breaker(fallos: int = 3, reinicio_s: int = 30) -> pybreaker.CircuitBreaker:
    """Tras ``fallos`` errores seguidos se abre ``reinicio_s`` segundos y deja de insistir.

    NOT_FOUND no cuenta como fallo: el catálogo respondió correctamente.
    """
    return pybreaker.CircuitBreaker(
        fail_max=fallos,
        reset_timeout=reinicio_s,
        exclude=[ServicioDesconocido],
        listeners=[_RegistroBreaker()],
        name="catalogo",
    )


class CatalogoGrpc:
    def __init__(self, direccion: str, breaker: pybreaker.CircuitBreaker) -> None:
        self._canal = crear_canal(direccion)
        self._stub = catalogo_pb2_grpc.CatalogoServiceStub(self._canal)  # type: ignore[no-untyped-call]
        self._breaker = breaker

    @property
    def estado_breaker(self) -> str:
        return str(self._breaker.current_state)

    def obtener(self, servicio_id: str) -> InfoServicio:
        resultado: InfoServicio = self._breaker.call(self._obtener_con_reintentos, servicio_id)
        return resultado

    @retry(
        retry=retry_if_exception(_es_reintentable),
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=0.1, max=1),
        reraise=True,
    )
    def _obtener_con_reintentos(self, servicio_id: str) -> InfoServicio:
        try:
            s = self._stub.ObtenerServicio(
                catalogo_pb2.ObtenerServicioRequest(id=servicio_id),
                timeout=DEADLINE_S,
                metadata=metadata_salida(),
            )
        except grpc.RpcError as error:
            if error.code() is grpc.StatusCode.NOT_FOUND:
                raise ServicioDesconocido(servicio_id) from error
            raise
        return InfoServicio(s.id, s.nombre, s.categoria, s.precio_base_cop, s.semanas_estimadas)
