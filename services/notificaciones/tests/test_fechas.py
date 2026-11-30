from datetime import UTC, datetime

from notificaciones.fechas import fecha_larga, fecha_y_hora, hora_corta


def test_convierte_utc_a_hora_de_colombia() -> None:
    momento = datetime(2026, 11, 30, 22, 48, tzinfo=UTC)
    assert fecha_y_hora(momento) == "30 de noviembre de 2026, 5:48 p. m. (hora de Colombia)"


def test_cambio_de_dia_por_la_zona_horaria() -> None:
    # 03:10 UTC del 1 de enero aún es 31 de diciembre en Colombia (UTC-5).
    momento = datetime(2027, 1, 1, 3, 10, tzinfo=UTC)
    assert fecha_larga(momento) == "31 de diciembre de 2026"
    assert hora_corta(momento) == "10:10 p. m."


def test_mediodia_medianoche_y_fecha_sin_zona() -> None:
    assert hora_corta(datetime(2026, 6, 1, 17, 0, tzinfo=UTC)) == "12:00 p. m."
    assert hora_corta(datetime(2026, 6, 1, 5, 5)) == "12:05 a. m."  # sin zona = UTC
