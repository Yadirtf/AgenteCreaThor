from cotizador.requisitos import a_hechos


def test_convierte_tipos() -> None:
    hechos = a_hechos({"usuarios": " 50 ", "pagos": "Sí", "urgencia": "urgente"})
    assert hechos == {"usuarios": 50, "pagos": True, "urgencia": "alta"}


def test_lista_blanca_impide_inyectar_hechos_derivados() -> None:
    assert a_hechos({"recargo_pct": "-90", "complejidad": "baja"}) == {}


def test_valores_invalidos_se_ignoran() -> None:
    assert a_hechos({"usuarios": "muchos", "sedes": "-2"}) == {}
