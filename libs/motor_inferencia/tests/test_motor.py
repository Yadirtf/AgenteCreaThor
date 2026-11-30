import pytest

from motor_inferencia import (
    Accion,
    CicloInfinito,
    Condicion,
    MotorInferencia,
    Operador,
    Regla,
    TipoAccion,
)


def regla(id_: str, si: list[Condicion], entonces: list[Accion], prioridad: int = 0) -> Regla:
    return Regla(id_, f"explica {id_}", tuple(si), tuple(entonces), prioridad)


def test_encadenamiento_hacia_adelante() -> None:
    """La conclusión de R01 activa R02: inferencia en cadena."""
    reglas = [
        regla("R02", [Condicion("b", Operador.IGUAL, True)], [Accion(TipoAccion.ASIGNAR, "c", 1)]),
        regla("R01", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.ASIGNAR, "b", True)]),
    ]
    resultado = MotorInferencia(reglas).inferir({"a": 1})
    assert resultado.hechos == {"a": 1, "b": True, "c": 1}
    assert [p.regla_id for p in resultado.traza] == ["R01", "R02"]


def test_prioridad_resuelve_conflictos() -> None:
    reglas = [
        regla("R01", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.AGREGAR, "orden", 1)]),
        regla(
            "R02",
            [Condicion("a", Operador.EXISTE)],
            [Accion(TipoAccion.AGREGAR, "orden", 2)],
            prioridad=10,
        ),
    ]
    assert MotorInferencia(reglas).inferir({"a": 1}).hechos["orden"] == [2, 1]


def test_refraccion_cada_regla_dispara_una_vez() -> None:
    reglas = [regla("R01", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.SUMAR, "n", 1)])]
    assert MotorInferencia(reglas).inferir({"a": 1}).hechos["n"] == 1


def test_sin_reglas_aplicables_devuelve_hechos_iniciales() -> None:
    reglas = [regla("R01", [Condicion("z", Operador.EXISTE)], [Accion(TipoAccion.SUMAR, "n", 1)])]
    resultado = MotorInferencia(reglas).inferir({"a": 1})
    assert resultado.hechos == {"a": 1}
    assert resultado.traza == ()


def test_no_modifica_los_hechos_de_entrada() -> None:
    entrada = {"a": 1}
    reglas = [regla("R01", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.SUMAR, "n", 1)])]
    MotorInferencia(reglas).inferir(entrada)
    assert entrada == {"a": 1}


def test_limite_de_ciclos() -> None:
    reglas = [
        regla(f"R{i:02d}", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.SUMAR, "n", 1)])
        for i in range(5)
    ]
    with pytest.raises(CicloInfinito):
        MotorInferencia(reglas, max_ciclos=3).inferir({"a": 1})


def test_explicacion_por_que() -> None:
    reglas = [
        regla("R01", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.SUMAR, "precio", 5)]),
        regla("R02", [Condicion("a", Operador.EXISTE)], [Accion(TipoAccion.ASIGNAR, "otro", 1)]),
    ]
    resultado = MotorInferencia(reglas).inferir({"a": 1})
    assert [p.regla_id for p in resultado.por_que("precio")] == ["R01"]
    assert resultado.reglas_aplicadas == ["R01: explica R01", "R02: explica R02"]
