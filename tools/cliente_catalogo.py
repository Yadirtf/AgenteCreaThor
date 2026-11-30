"""Cliente de consola de ms-catalogo (evidencia del taller gRPC).

Uso:
    uv run python tools/cliente_catalogo.py                  # lista todo (streaming)
    uv run python tools/cliente_catalogo.py --buscar hotel   # filtra por palabra clave
    uv run python tools/cliente_catalogo.py --id hotelos     # detalle (unary)
"""

import argparse
import time

import grpc

from contratos.v1 import catalogo_pb2, catalogo_pb2_grpc


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--direccion", default="localhost:50051")
    args.add_argument("--id", help="ObtenerServicio (unary)")
    args.add_argument("--buscar", default="", help="palabra clave para ListarServicios")
    args.add_argument("--presupuesto", type=int, default=0)
    opciones = args.parse_args()

    metadata = (("x-correlation-id", f"consola-{int(time.time())}"),)
    with grpc.insecure_channel(opciones.direccion) as canal:
        stub = catalogo_pb2_grpc.CatalogoServiceStub(canal)  # type: ignore[no-untyped-call]
        if opciones.id:
            s = stub.ObtenerServicio(
                catalogo_pb2.ObtenerServicioRequest(id=opciones.id), timeout=2, metadata=metadata
            )
            print(f"[unary] {s.nombre}: ${s.precio_base_cop:,} COP · {s.semanas_estimadas} sem")
            print(f"        {s.descripcion}")
            return
        pedido = catalogo_pb2.ListarServiciosRequest(
            palabra_clave=opciones.buscar, presupuesto_max=opciones.presupuesto
        )
        inicio = time.perf_counter()
        for i, s in enumerate(stub.ListarServicios(pedido, timeout=2, metadata=metadata), 1):
            ms = (time.perf_counter() - inicio) * 1000
            print(f"[stream #{i} · {ms:6.1f} ms] {s.id:<18} {s.nombre:<22} ${s.precio_base_cop:,}")


if __name__ == "__main__":
    main()
