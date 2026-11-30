"""Adaptador de entrada gRPC del cotizador."""

import grpc

from contratos.v1 import cotizador_pb2, cotizador_pb2_grpc
from cotizador.casos_uso import Cotizador
from cotizador.dominio import CatalogoNoDisponible, Cotizacion, ServicioDesconocido


class CotizadorServicer(cotizador_pb2_grpc.CotizadorServiceServicer):
    def __init__(self, cotizador: Cotizador) -> None:
        self._cotizador = cotizador

    def Cotizar(  # noqa: N802 (nombre definido por el contrato gRPC)
        self, request: cotizador_pb2.CotizarRequest, context: grpc.ServicerContext
    ) -> cotizador_pb2.Cotizacion:
        if not request.servicio_id:
            context.abort(grpc.StatusCode.INVALID_ARGUMENT, "servicio_id es obligatorio")
        try:
            c = self._cotizador.cotizar(
                request.servicio_id, request.lead_id or "anonimo", dict(request.requisitos)
            )
        except ServicioDesconocido:
            context.abort(grpc.StatusCode.NOT_FOUND, f"Servicio '{request.servicio_id}' no existe")
        except CatalogoNoDisponible:
            context.abort(grpc.StatusCode.UNAVAILABLE, "Catálogo y caché no disponibles")
        return a_mensaje(c)


def a_mensaje(c: Cotizacion) -> cotizador_pb2.Cotizacion:
    explicacion = [*c.reglas_aplicadas, *(f"Aviso: {a}" for a in c.advertencias)]
    return cotizador_pb2.Cotizacion(
        id=c.id,
        precio_min_cop=c.precio_min_cop,
        precio_max_cop=c.precio_max_cop,
        reglas_aplicadas=explicacion,
        catalogo_en_cache=c.catalogo_en_cache,
        semanas_estimadas=c.semanas_estimadas,
        servicio_nombre=c.servicio_nombre,
    )
