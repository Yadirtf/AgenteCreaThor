"""cotizador → catálogo por gRPC real (dos servidores en proceso, sin Docker)."""

from collections.abc import Iterator

import grpc
import pytest

from catalogo.adaptadores.memoria import RepositorioEnMemoria as RepoCatalogo
from catalogo.casos_uso import Catalogo
from catalogo.semilla import cargar_semilla
from catalogo.servidor import crear_servidor as servidor_catalogo
from comun.eventos import ProductorEnMemoria
from contratos.v1 import cotizador_pb2, cotizador_pb2_grpc
from cotizador.adaptadores.cache import CacheEnMemoria
from cotizador.adaptadores.catalogo_grpc import CatalogoGrpc, crear_breaker
from cotizador.adaptadores.catalogo_resiliente import CatalogoResiliente
from cotizador.adaptadores.repositorio import RepositorioEnMemoria
from cotizador.calculadora import Calculadora
from cotizador.casos_uso import Cotizador
from cotizador.servidor import crear_servidor as servidor_cotizador


@pytest.fixture
def sistema() -> Iterator[tuple[grpc.Channel, grpc.Server]]:
    catalogo, puerto_cat = servidor_catalogo(
        Catalogo(RepoCatalogo(cargar_semilla())), "127.0.0.1:0"
    )
    catalogo.start()
    cotizador = Cotizador(
        CatalogoResiliente(
            CatalogoGrpc(f"127.0.0.1:{puerto_cat}", crear_breaker()), CacheEnMemoria()
        ),
        Calculadora.desde_archivo(),
        RepositorioEnMemoria(),
        ProductorEnMemoria(),
    )
    servidor, puerto = servidor_cotizador(cotizador, "127.0.0.1:0")
    servidor.start()
    with grpc.insecure_channel(f"127.0.0.1:{puerto}") as canal:
        yield canal, catalogo
    servidor.stop(None)
    catalogo.stop(None)


def cotizar(canal: grpc.Channel, servicio: str = "hotelos") -> cotizador_pb2.Cotizacion:
    stub = cotizador_pb2_grpc.CotizadorServiceStub(canal)
    return stub.Cotizar(
        cotizador_pb2.CotizarRequest(
            servicio_id=servicio, lead_id="L-9", requisitos={"pagos": "si"}
        ),
        timeout=5,
    )


def test_cotiza_con_catalogo_vivo(sistema: tuple[grpc.Channel, grpc.Server]) -> None:
    canal, _ = sistema
    c = cotizar(canal)
    assert c.precio_min_cop == 4_200_000  # 3.5 M + 20 %
    assert not c.catalogo_en_cache
    assert c.reglas_aplicadas[0].startswith("P01")


def test_escenario_caos_catalogo_caido(sistema: tuple[grpc.Channel, grpc.Server]) -> None:
    canal, catalogo = sistema
    cotizar(canal)  # llena la caché
    catalogo.stop(None)  # ./chaos/caer.sh catalogo
    c = cotizar(canal)
    assert c.catalogo_en_cache
    assert c.precio_min_cop == 4_200_000


def test_servicio_inexistente(sistema: tuple[grpc.Channel, grpc.Server]) -> None:
    canal, _ = sistema
    with pytest.raises(grpc.RpcError) as error:
        cotizar(canal, "nada")
    assert error.value.code() is grpc.StatusCode.NOT_FOUND
