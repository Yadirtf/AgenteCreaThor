"""Adaptador de entrada gRPC: traduce mensajes protobuf a casos de uso."""

import logging
from collections.abc import Iterator

import grpc

from catalogo.casos_uso import Catalogo
from catalogo.dominio import Filtro, Servicio, ServicioNoEncontrado
from contratos.v1 import catalogo_pb2, catalogo_pb2_grpc

log = logging.getLogger(__name__)


class CatalogoServicer(catalogo_pb2_grpc.CatalogoServiceServicer):
    def __init__(self, catalogo: Catalogo) -> None:
        self._catalogo = catalogo

    def ObtenerServicio(  # noqa: N802 (nombre definido por el contrato gRPC)
        self, request: catalogo_pb2.ObtenerServicioRequest, context: grpc.ServicerContext
    ) -> catalogo_pb2.Servicio:
        log.info("ObtenerServicio", extra={"datos": {"id": request.id}})
        try:
            return a_mensaje(self._catalogo.obtener(request.id))
        except ServicioNoEncontrado:
            context.abort(grpc.StatusCode.NOT_FOUND, f"Servicio '{request.id}' no existe")
            raise  # inalcanzable: abort lanza una excepción

    def ListarServicios(  # noqa: N802
        self, request: catalogo_pb2.ListarServiciosRequest, context: grpc.ServicerContext
    ) -> Iterator[catalogo_pb2.Servicio]:
        filtro = Filtro(request.categoria, request.palabra_clave, request.presupuesto_max)
        log.info("ListarServicios", extra={"datos": {"filtro": str(filtro)}})
        for servicio in self._catalogo.buscar(filtro):
            if not context.is_active():  # el cliente canceló o venció su deadline
                return
            yield a_mensaje(servicio)


def a_mensaje(s: Servicio) -> catalogo_pb2.Servicio:
    return catalogo_pb2.Servicio(
        id=s.id,
        nombre=s.nombre,
        descripcion=s.descripcion,
        categoria=s.categoria,
        precio_base_cop=s.precio_base_cop,
        semanas_estimadas=s.semanas_estimadas,
        casos_de_uso=list(s.casos_de_uso),
    )
