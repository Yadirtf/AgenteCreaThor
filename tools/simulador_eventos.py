"""Publica una ráfaga de eventos en Kafka para la demo (consumer lag, rebalanceo).

Uso:
    uv run python tools/simulador_eventos.py --cantidad 20
"""

import argparse
import random
import time

from comun.eventos import Evento, TipoEvento
from comun.eventos.kafka_productor import ProductorKafka

SERVICIOS = [("hotelos", "HotelOS"), ("tiquetera-qr", "Tiquetera QR"), ("landing-ia", "Landing")]


def evento_aleatorio(i: int) -> Evento:
    servicio, nombre = random.choice(SERVICIOS)  # noqa: S311 (datos de demo)
    minimo = random.randrange(1_000_000, 6_000_000, 100_000)  # noqa: S311
    return Evento(
        tipo=TipoEvento.COTIZACION_GENERADA,
        lead_id=f"SIM-{i % 7:03d}",  # 7 clientes: varios eventos caen en la misma partición
        correlation_id=f"simulador-{i}",
        datos={
            "cotizacion_id": f"C-SIM-{i}",
            "servicio": servicio,
            "servicio_nombre": nombre,
            "precio_min_cop": minimo,
            "precio_max_cop": int(minimo * 1.2),
            "semanas": random.randint(2, 10),  # noqa: S311
            "reglas_aplicadas": ["SIM: evento de prueba del simulador"],
        },
    )


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--bootstrap", default="localhost:9094")
    args.add_argument("--cantidad", type=int, default=20)
    args.add_argument("--pausa", type=float, default=0.05)
    opciones = args.parse_args()

    productor = ProductorKafka(opciones.bootstrap)
    for i in range(opciones.cantidad):
        productor.publicar(evento_aleatorio(i))
        time.sleep(opciones.pausa)
    productor.cerrar()
    print(f"Publicados {opciones.cantidad} eventos en ventas.eventos")


if __name__ == "__main__":
    main()
