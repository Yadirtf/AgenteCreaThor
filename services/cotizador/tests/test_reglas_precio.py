"""Una prueba por regla de la base de conocimiento (Sistemas Expertos)."""

import pytest

from cotizador.calculadora import Calculadora
from cotizador.dominio import InfoServicio


def reglas_disparadas(calc: Calculadora, servicio: InfoServicio, req: dict[str, str]) -> set[str]:
    return {r.split(":")[0] for r in calc.estimar(servicio, req).reglas_aplicadas}


@pytest.mark.parametrize(
    ("requisitos", "regla"),
    [
        ({"pagos": "si"}, "P01"),
        ({"usuarios": "100"}, "P02"),
        ({"usuarios": "500"}, "P03"),
        ({"integraciones": "2"}, "P04"),
        ({"integraciones": "3"}, "P05"),
        ({"sedes": "2"}, "P06"),
        ({"idiomas": "2"}, "P07"),
        ({"diseno_personalizado": "sí"}, "P08"),
        ({"mantenimiento": "true"}, "P09"),
        ({"urgencia": "urgente"}, "P10"),
    ],
)
def test_cada_regla_se_dispara_con_su_condicion(
    calculadora: Calculadora, servicio: InfoServicio, requisitos: dict[str, str], regla: str
) -> None:
    assert reglas_disparadas(calculadora, servicio, requisitos) == {regla}


@pytest.mark.parametrize(
    ("requisitos", "no_debe"),
    [
        ({"usuarios": "99"}, "P02"),
        ({"usuarios": "499"}, "P03"),
        ({"integraciones": "0"}, "P04"),
        ({"sedes": "1"}, "P06"),
        ({"pagos": "no"}, "P01"),
    ],
)
def test_limites_de_las_reglas(
    calculadora: Calculadora, servicio: InfoServicio, requisitos: dict[str, str], no_debe: str
) -> None:
    assert no_debe not in reglas_disparadas(calculadora, servicio, requisitos)


def test_sin_requisitos_precio_base(calculadora: Calculadora, servicio: InfoServicio) -> None:
    e = calculadora.estimar(servicio, {})
    assert (e.precio_min_cop, e.precio_max_cop, e.semanas) == (1_000_000, 1_200_000, 6)
    assert e.reglas_aplicadas == ()


def test_recargo_se_aplica_al_precio(calculadora: Calculadora, servicio: InfoServicio) -> None:
    e = calculadora.estimar(servicio, {"pagos": "si"})
    assert e.precio_min_cop == 1_200_000  # +20 %
    assert e.precio_max_cop == 1_440_000  # +20 % de margen base
    assert e.semanas == 7
    assert e.reglas_aplicadas == ("P01: +20 % por integración con pasarela de pagos",)


def test_encadenamiento_complejidad_alta(calculadora: Calculadora, servicio: InfoServicio) -> None:
    """P01 + P03 suman 55 % → P20 deduce complejidad alta → P21 amplía el rango."""
    e = calculadora.estimar(servicio, {"pagos": "si", "usuarios": "800"})
    ids = [r.split(":")[0] for r in e.reglas_aplicadas]
    assert ids[-2:] == ["P20", "P21"]
    assert e.precio_min_cop == 1_550_000
    assert e.precio_max_cop == 2_090_000  # margen 20 + 15 = 35 %
    assert e.semanas == 6 + 1 + 2 + 2
    assert not e.requiere_revision_humana


def test_urgente_y_complejo_requiere_humano(
    calculadora: Calculadora, servicio: InfoServicio
) -> None:
    e = calculadora.estimar(servicio, {"usuarios": "800", "urgencia": "alta"})
    assert e.requiere_revision_humana
    assert len(e.advertencias) == 2
