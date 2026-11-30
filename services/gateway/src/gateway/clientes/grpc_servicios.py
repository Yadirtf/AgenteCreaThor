"""Clientes gRPC de catálogo y cotizador (deadline en cada llamada)."""

from typing import Any

import grpc

from comun.grpc_util import metadata_salida
from contratos.v1 import catalogo_pb2, catalogo_pb2_grpc, cotizador_pb2, cotizador_pb2_grpc
from gateway.clientes.errores import NoEncontrado, ServicioNoDisponible


def _traducir(error: grpc.RpcError, servicio: str) -> Exception:
    if error.code() is grpc.StatusCode.NOT_FOUND:
        return NoEncontrado(error.details())
    return ServicioNoDisponible(servicio)


def _servicio_a_dict(s: catalogo_pb2.Servicio) -> dict[str, Any]:
    return {
        "id": s.id,
        "nombre": s.nombre,
        "descripcion": s.descripcion,
        "categoria": s.categoria,
        "precio_base_cop": s.precio_base_cop,
        "semanas_estimadas": s.semanas_estimadas,
        "casos_de_uso": list(s.casos_de_uso),
    }


class ClienteCatalogo:
    def __init__(self, direccion: str, timeout_s: float) -> None:
        self._stub = catalogo_pb2_grpc.CatalogoServiceStub(grpc.insecure_channel(direccion))  # type: ignore[no-untyped-call]
        self._timeout = timeout_s

    def buscar(self, palabra_clave: str = "", presupuesto_max: int = 0) -> list[dict[str, Any]]:
        """Consume el server-streaming: los servicios llegan uno a uno."""
        try:
            flujo = self._stub.ListarServicios(
                catalogo_pb2.ListarServiciosRequest(
                    palabra_clave=palabra_clave, presupuesto_max=presupuesto_max
                ),
                timeout=self._timeout,
                metadata=metadata_salida(),
            )
            return [_servicio_a_dict(s) for s in flujo]
        except grpc.RpcError as error:
            raise _traducir(error, "catalogo") from error

    def obtener(self, servicio_id: str) -> dict[str, Any]:
        try:
            s = self._stub.ObtenerServicio(
                catalogo_pb2.ObtenerServicioRequest(id=servicio_id),
                timeout=self._timeout,
                metadata=metadata_salida(),
            )
        except grpc.RpcError as error:
            raise _traducir(error, "catalogo") from error
        return _servicio_a_dict(s)


class ClienteCotizador:
    def __init__(self, direccion: str, timeout_s: float) -> None:
        self._stub = cotizador_pb2_grpc.CotizadorServiceStub(grpc.insecure_channel(direccion))  # type: ignore[no-untyped-call]
        # El cotizador puede reintentar contra el catálogo: se le da más margen.
        self._timeout = timeout_s * 3

    def cotizar(self, servicio_id: str, lead_id: str, requisitos: dict[str, str]) -> dict[str, Any]:
        try:
            c = self._stub.Cotizar(
                cotizador_pb2.CotizarRequest(
                    servicio_id=servicio_id, lead_id=lead_id, requisitos=requisitos
                ),
                timeout=self._timeout,
                metadata=metadata_salida(),
            )
        except grpc.RpcError as error:
            raise _traducir(error, "cotizador") from error
        return {
            "id": c.id,
            "servicio": c.servicio_nombre,
            "precio_min_cop": c.precio_min_cop,
            "precio_max_cop": c.precio_max_cop,
            "semanas_estimadas": c.semanas_estimadas,
            "reglas_aplicadas": list(c.reglas_aplicadas),
            "catalogo_en_cache": c.catalogo_en_cache,
        }
