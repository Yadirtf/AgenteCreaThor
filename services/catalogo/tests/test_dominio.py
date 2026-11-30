from catalogo.dominio import Filtro, Servicio

HOTEL = Servicio("hotelos", "HotelOS", "Gestión hotelera", "software", 3_500_000, 6, ("hotelería",))


def test_filtro_vacio_acepta_todo() -> None:
    assert Filtro().acepta(HOTEL)


def test_filtra_por_categoria() -> None:
    assert not Filtro(categoria="web").acepta(HOTEL)


def test_filtra_por_presupuesto() -> None:
    assert not Filtro(presupuesto_max=1_000_000).acepta(HOTEL)
    assert Filtro(presupuesto_max=3_500_000).acepta(HOTEL)


def test_palabra_clave_ignora_tildes_y_mayusculas() -> None:
    assert Filtro(palabra_clave="HOTELERIA").acepta(HOTEL)
    assert not Filtro(palabra_clave="gimnasio").acepta(HOTEL)
