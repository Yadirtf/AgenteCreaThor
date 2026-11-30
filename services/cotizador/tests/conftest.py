import pytest

from cotizador.calculadora import Calculadora
from cotizador.dominio import InfoServicio

HOTELOS = InfoServicio("hotelos", "HotelOS", "software", 1_000_000, 6)


@pytest.fixture(scope="session")
def calculadora() -> Calculadora:
    return Calculadora.desde_archivo()


@pytest.fixture
def servicio() -> InfoServicio:
    return HOTELOS
