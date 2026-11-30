import pytest

from motor_inferencia import Condicion, Operador


@pytest.mark.parametrize(
    ("operador", "valor", "hecho", "esperado"),
    [
        (Operador.IGUAL, "si", "si", True),
        (Operador.DISTINTO, "si", "no", True),
        (Operador.MAYOR, 10, 11, True),
        (Operador.MAYOR_IGUAL, 10, 10, True),
        (Operador.MENOR, 10, 11, False),
        (Operador.MENOR_IGUAL, 10, 10, True),
        (Operador.EN, ["a", "b"], "b", True),
        (Operador.CONTIENE, "pagos", ["pagos", "sms"], True),
    ],
)
def test_operadores(operador: Operador, valor: object, hecho: object, esperado: bool) -> None:
    assert Condicion("x", operador, valor).se_cumple({"x": hecho}) is esperado


def test_hecho_ausente_no_se_cumple() -> None:
    assert not Condicion("x", Operador.IGUAL, 1).se_cumple({})


def test_existe_y_no_existe() -> None:
    assert Condicion("x", Operador.EXISTE).se_cumple({"x": None})
    assert Condicion("x", Operador.NO_EXISTE).se_cumple({})


def test_tipos_incomparables_no_lanzan_error() -> None:
    assert not Condicion("x", Operador.MAYOR, 5).se_cumple({"x": "texto"})
