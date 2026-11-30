"""Prueba del servidor gRPC real en un puerto efímero (sin Docker)."""

from collections.abc import Iterator

import grpc
import pytest
from grpc_health.v1 import health_pb2, health_pb2_grpc

from catalogo.adaptadores.memoria import RepositorioEnMemoria
from catalogo.casos_uso import Catalogo
from catalogo.semilla import cargar_semilla
from catalogo.servidor import crear_servidor
from contratos.v1 import catalogo_pb2, catalogo_pb2_grpc


@pytest.fixture(scope="module")
def canal() -> Iterator[grpc.Channel]:
    catalogo = Catalogo(RepositorioEnMemoria(cargar_semilla()))
    servidor, puerto = crear_servidor(catalogo, "127.0.0.1:0")
    servidor.start()
    with grpc.insecure_channel(f"127.0.0.1:{puerto}") as ch:
        yield ch
    servidor.stop(None)


def test_obtener_servicio_unary(canal: grpc.Channel) -> None:
    stub = catalogo_pb2_grpc.CatalogoServiceStub(canal)
    respuesta = stub.ObtenerServicio(catalogo_pb2.ObtenerServicioRequest(id="hotelos"), timeout=2)
    assert respuesta.nombre == "HotelOS"


def test_servicio_inexistente_da_not_found(canal: grpc.Channel) -> None:
    stub = catalogo_pb2_grpc.CatalogoServiceStub(canal)
    with pytest.raises(grpc.RpcError) as error:
        stub.ObtenerServicio(catalogo_pb2.ObtenerServicioRequest(id="nada"), timeout=2)
    assert error.value.code() is grpc.StatusCode.NOT_FOUND


def test_listar_servicios_streaming(canal: grpc.Channel) -> None:
    stub = catalogo_pb2_grpc.CatalogoServiceStub(canal)
    flujo = stub.ListarServicios(catalogo_pb2.ListarServiciosRequest(categoria="apps"), timeout=2)
    assert {s.id for s in flujo} == {"tiquetera-qr", "app-android"}


def test_health_check_estandar(canal: grpc.Channel) -> None:
    stub = health_pb2_grpc.HealthStub(canal)
    respuesta = stub.Check(health_pb2.HealthCheckRequest(service=""), timeout=2)
    assert respuesta.status == health_pb2.HealthCheckResponse.SERVING
