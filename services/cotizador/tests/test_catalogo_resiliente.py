import grpc
import pybreaker
import pytest

from cotizador.adaptadores.cache import CacheEnMemoria
from cotizador.adaptadores.catalogo_grpc import CatalogoGrpc, crear_breaker
from cotizador.adaptadores.catalogo_resiliente import CatalogoResiliente
from cotizador.dominio import CatalogoNoDisponible, InfoServicio, ServicioDesconocido

HOTEL = InfoServicio("hotelos", "HotelOS", "software", 1_000_000, 6)


class ClienteFalso:
    def __init__(self) -> None:
        self.caido = False

    def obtener(self, servicio_id: str) -> InfoServicio:
        if self.caido:
            raise ConnectionError("catálogo apagado")
        if servicio_id != HOTEL.id:
            raise ServicioDesconocido(servicio_id)
        return HOTEL


def test_usa_catalogo_vivo_y_llena_cache() -> None:
    cache = CacheEnMemoria()
    servicio, en_cache = CatalogoResiliente(ClienteFalso(), cache).obtener("hotelos")
    assert (servicio, en_cache) == (HOTEL, False)
    assert cache.leer("hotelos") == HOTEL


def test_catalogo_caido_responde_desde_cache() -> None:
    cliente = ClienteFalso()
    fuente = CatalogoResiliente(cliente, CacheEnMemoria())
    fuente.obtener("hotelos")
    cliente.caido = True
    assert fuente.obtener("hotelos") == (HOTEL, True)


def test_sin_catalogo_ni_cache_falla_con_error_de_dominio() -> None:
    cliente = ClienteFalso()
    cliente.caido = True
    with pytest.raises(CatalogoNoDisponible):
        CatalogoResiliente(cliente, CacheEnMemoria()).obtener("hotelos")


def test_servicio_desconocido_no_usa_cache() -> None:
    with pytest.raises(ServicioDesconocido):
        CatalogoResiliente(ClienteFalso(), CacheEnMemoria()).obtener("nada")


def test_circuit_breaker_se_abre_tras_tres_fallos() -> None:
    breaker = crear_breaker(fallos=3, reinicio_s=30)
    cliente = CatalogoGrpc("127.0.0.1:1", breaker)  # puerto sin servidor
    for _ in range(2):
        with pytest.raises(grpc.RpcError):
            cliente.obtener("hotelos")
    with pytest.raises(pybreaker.CircuitBreakerError):
        cliente.obtener("hotelos")  # el tercer fallo abre el circuito
    assert cliente.estado_breaker == "open"
