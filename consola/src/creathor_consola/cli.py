"""CLI `creathor-experto`: prueba el sistema experto sin LLM (útil para el video y para depurar).

creathor-experto servicios [necesidad]
creathor-experto cotizar <servicio_id> [--usuarios N] [--pagos] [--urgente] ...
creathor-experto calificar <presupuesto_cop> [--urgente] [--decisor]
creathor-experto disponibilidad
creathor-experto citas
"""

import argparse
import json
from typing import Any

from creathor_consola.cotizador import Requisitos
from creathor_consola.herramientas import Herramientas


def _imprimir(datos: dict[str, Any]) -> None:
    print(json.dumps(datos, ensure_ascii=False, indent=2))


def _parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="creathor-experto", description="Sistema experto CreaThor por consola"
    )
    sub = p.add_subparsers(dest="comando", required=True)
    s = sub.add_parser("servicios")
    s.add_argument("necesidad", nargs="*")
    c = sub.add_parser("cotizar")
    c.add_argument("servicio_id")
    c.add_argument("--cliente", default="Cliente de prueba")
    c.add_argument("--usuarios", type=int, default=0)
    c.add_argument("--integraciones", type=int, default=0)
    c.add_argument("--sedes", type=int, default=1)
    c.add_argument("--idiomas", type=int, default=1)
    c.add_argument("--pagos", action="store_true")
    c.add_argument("--diseno", action="store_true")
    c.add_argument("--mantenimiento", action="store_true")
    c.add_argument("--urgente", action="store_true")
    k = sub.add_parser("calificar")
    k.add_argument("presupuesto_cop", type=int)
    k.add_argument("--urgente", action="store_true")
    k.add_argument("--decisor", action="store_true")
    sub.add_parser("disponibilidad")
    sub.add_parser("citas")
    return p


def main() -> None:
    a = _parser().parse_args()
    h = Herramientas()
    if a.comando == "servicios":
        _imprimir(h.listar_servicios(" ".join(a.necesidad)))
    elif a.comando == "cotizar":
        req = Requisitos(
            a.usuarios,
            a.integraciones,
            a.sedes,
            a.idiomas,
            a.pagos,
            a.diseno,
            a.mantenimiento,
            "alta" if a.urgente else "normal",
        )
        _imprimir(h.cotizar(a.servicio_id, a.cliente, req))
    elif a.comando == "calificar":
        _imprimir(
            h.calificar_cliente(a.presupuesto_cop, "alta" if a.urgente else "normal", a.decisor)
        )
    elif a.comando == "disponibilidad":
        _imprimir(h.ver_disponibilidad())
    else:
        _imprimir(h.ver_citas())


if __name__ == "__main__":
    main()
