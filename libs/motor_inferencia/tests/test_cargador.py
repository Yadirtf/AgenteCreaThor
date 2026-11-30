import pytest

from motor_inferencia import BaseConocimientoInvalida, MotorInferencia, cargar_reglas_desde_texto

VALIDO = """
version: 1
reglas:
  - id: R01
    explicacion: "+20 % por pasarela de pagos"
    prioridad: 5
    si:
      - {hecho: pagos, op: "==", valor: si}
    entonces:
      - {hecho: recargo_pct, tipo: sumar, valor: 20}
"""


def test_carga_y_ejecuta() -> None:
    reglas = cargar_reglas_desde_texto(VALIDO)
    resultado = MotorInferencia(reglas).inferir({"pagos": "si"})
    assert resultado.hechos["recargo_pct"] == 20


@pytest.mark.parametrize(
    "texto",
    [
        "no: [es, una base",  # YAML mal formado
        "version: 1\nreglas: []",  # sin reglas
        VALIDO.replace("R01", "regla-1"),  # id con formato inválido
        VALIDO.replace('op: "=="', 'op: "~"'),  # operador desconocido
        VALIDO.replace("valor: 20", "valor: veinte"),  # sumar no numérico
        VALIDO + VALIDO.split("reglas:")[1],  # id repetido
        VALIDO.replace("prioridad: 5", "prioridad: 5\n    extra: 1"),  # campo desconocido
        "!!python/object/apply:os.system ['echo hackeado']",  # YAML inseguro
    ],
)
def test_rechaza_bases_invalidas(texto: str) -> None:
    with pytest.raises(BaseConocimientoInvalida):
        cargar_reglas_desde_texto(texto)
