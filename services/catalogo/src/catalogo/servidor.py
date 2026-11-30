"""Construcción del servidor gRPC con salud estándar e interceptor de correlación."""

from concurrent import futures

import grpc
from grpc_health.v1 import health, health_pb2, health_pb2_grpc

from catalogo.adaptadores.grpc_servidor import CatalogoServicer
from catalogo.casos_uso import Catalogo
from comun.grpc_util import InterceptorCorrelacion
from contratos.v1 import catalogo_pb2_grpc

NOMBRE_SERVICIO = "contratos.v1.CatalogoService"


def crear_servidor(catalogo: Catalogo, direccion: str) -> tuple[grpc.Server, int]:
    """Devuelve el servidor y el puerto real (útil con puerto 0 en pruebas)."""
    servidor = grpc.server(
        futures.ThreadPoolExecutor(max_workers=10),
        interceptors=[InterceptorCorrelacion()],
    )
    servicer = CatalogoServicer(catalogo)
    catalogo_pb2_grpc.add_CatalogoServiceServicer_to_server(servicer, servidor)  # type: ignore[no-untyped-call]
    salud = health.HealthServicer()
    salud.set("", health_pb2.HealthCheckResponse.SERVING)
    salud.set(NOMBRE_SERVICIO, health_pb2.HealthCheckResponse.SERVING)
    health_pb2_grpc.add_HealthServicer_to_server(salud, servidor)
    puerto = servidor.add_insecure_port(direccion)
    return servidor, puerto
