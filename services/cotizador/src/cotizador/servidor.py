"""Construcción del servidor gRPC del cotizador."""

from concurrent import futures

import grpc
from grpc_health.v1 import health, health_pb2, health_pb2_grpc

from comun.grpc_util import InterceptorCorrelacion
from contratos.v1 import cotizador_pb2_grpc
from cotizador.adaptadores.grpc_servidor import CotizadorServicer
from cotizador.casos_uso import Cotizador


def crear_servidor(cotizador: Cotizador, direccion: str) -> tuple[grpc.Server, int]:
    servidor = grpc.server(
        futures.ThreadPoolExecutor(max_workers=10),
        interceptors=[InterceptorCorrelacion()],
    )
    servicer = CotizadorServicer(cotizador)
    cotizador_pb2_grpc.add_CotizadorServiceServicer_to_server(servicer, servidor)  # type: ignore[no-untyped-call]
    salud = health.HealthServicer()
    salud.set("", health_pb2.HealthCheckResponse.SERVING)
    health_pb2_grpc.add_HealthServicer_to_server(salud, servidor)
    puerto = servidor.add_insecure_port(direccion)
    return servidor, puerto
