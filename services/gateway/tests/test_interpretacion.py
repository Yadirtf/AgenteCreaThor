import pytest

from gateway.conversacion.interpretacion import extraer_nombre


@pytest.mark.parametrize(
    ("texto", "nombre"),
    [
        ("Hola, me llamo Adrian", "Adrian"),
        ("adrian", "Adrian"),
        ("Buenas tardes, soy María José", "María José"),
        ("Mi nombre es Ana López.", "Ana López"),
        ("Juan", "Juan"),
    ],
)
def test_extrae_el_nombre_de_la_presentacion(texto: str, nombre: str) -> None:
    assert extraer_nombre(texto) == nombre
