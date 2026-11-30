from catalogo.semilla import cargar_semilla


def test_semilla_tiene_los_cinco_servicios() -> None:
    ids = {s.id for s in cargar_semilla()}
    assert ids == {"hotelos", "tiquetera-qr", "landing-ia", "app-android", "desarrollo-medida"}


def test_semilla_precios_positivos() -> None:
    assert all(s.precio_base_cop > 0 and s.semanas_estimadas > 0 for s in cargar_semilla())
