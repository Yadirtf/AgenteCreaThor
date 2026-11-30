"""Sondas de salud para los healthchecks de Docker.

Uso: ``python -m comun.sondas grpc localhost:50051`` o ``python -m comun.sondas http URL``.
"""

import sys
import urllib.request

import grpc
from grpc_health.v1 import health_pb2, health_pb2_grpc


def grpc_sano(direccion: str, timeout: float = 2.0) -> bool:
    try:
        with grpc.insecure_channel(direccion) as canal:
            stub = health_pb2_grpc.HealthStub(canal)
            respuesta = stub.Check(health_pb2.HealthCheckRequest(), timeout=timeout)
    except grpc.RpcError:
        return False
    return bool(respuesta.status == health_pb2.HealthCheckResponse.SERVING)


def http_sano(url: str, timeout: float = 2.0) -> bool:
    if not url.startswith(("http://", "https://")):
        return False
    try:
        with urllib.request.urlopen(url, timeout=timeout) as respuesta:  # noqa: S310 (esquema validado)
            return 200 <= int(respuesta.status) < 300
    except OSError:
        return False


if __name__ == "__main__":
    tipo, destino = sys.argv[1], sys.argv[2]
    sano = grpc_sano(destino) if tipo == "grpc" else http_sano(destino)
    sys.exit(0 if sano else 1)
