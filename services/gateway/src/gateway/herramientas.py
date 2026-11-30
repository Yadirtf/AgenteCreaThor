"""Herramientas del agente (las mismas para el chat web y para Hermes vía MCP).

Cada herramienta devuelve un diccionario. Si un microservicio está caído,
devuelve ``{"disponible": False, "alternativa": "..."}`` en lugar de lanzar,
para que el agente sepa qué decirle al cliente (degradación elegante).
"""

import logging
from typing import Any

from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from gateway.clientes.errores import Conflicto, NoEncontrado, ServicioNoDisponible
from gateway.clientes.grpc_servicios import ClienteCatalogo, ClienteCotizador
from gateway.clientes.http_servicios import ClienteAgenda, ClienteCrm
from gateway.pendientes import ColaPendientes

log = logging.getLogger(__name__)

ALTERNATIVAS = {
    "catalogo": "Muestra los servicios generales y ofrece que Yadir envíe el detalle.",
    "cotizador": "Explica que el precio lo confirma Yadir y ofrece agendar una reunión.",
    "crm": "Continúa la conversación; los datos se guardarán apenas el CRM vuelva.",
    "agenda": "Pide el horario preferido del cliente; Yadir le escribirá hoy para confirmar.",
}


def no_disponible(servicio: str) -> dict[str, Any]:
    return {"disponible": False, "servicio": servicio, "alternativa": ALTERNATIVAS[servicio]}


class Herramientas:
    def __init__(
        self,
        catalogo: ClienteCatalogo,
        cotizador: ClienteCotizador,
        crm: ClienteCrm,
        agenda: ClienteAgenda,
        pendientes: ColaPendientes,
    ) -> None:
        self._catalogo = catalogo
        self._cotizador = cotizador
        self._crm = crm
        self._agenda = agenda
        self._pendientes = pendientes

    def buscar_servicios(self, necesidad: str = "", presupuesto_max: int = 0) -> dict[str, Any]:
        """Si nada coincide con la necesidad, devuelve todo el catálogo (``coincide=False``)."""
        try:
            servicios = self._catalogo.buscar(necesidad, presupuesto_max)
            coincide = bool(servicios)
            if not servicios and necesidad:
                servicios = self._catalogo.buscar("", presupuesto_max)
        except ServicioNoDisponible:
            return no_disponible("catalogo")
        return {"disponible": True, "coincide": coincide, "servicios": servicios}

    def detalle_servicio(self, servicio_id: str) -> dict[str, Any]:
        try:
            return {"disponible": True, "servicio": self._catalogo.obtener(servicio_id)}
        except NoEncontrado:
            return {"disponible": True, "error": f"No existe el servicio '{servicio_id}'"}
        except ServicioNoDisponible:
            return no_disponible("catalogo")

    def cotizar(self, servicio_id: str, lead_id: str, requisitos: dict[str, str]) -> dict[str, Any]:
        try:
            cotizacion = self._cotizador.cotizar(servicio_id, lead_id, requisitos)
        except NoEncontrado:
            return {"disponible": True, "error": f"No existe el servicio '{servicio_id}'"}
        except ServicioNoDisponible:
            return no_disponible("cotizador")
        return {"disponible": True, "cotizacion": cotizacion}

    def registrar_lead(self, datos: dict[str, Any]) -> dict[str, Any]:
        try:
            return {"disponible": True, "lead": self._registrar_con_reintentos(datos)}
        except ServicioNoDisponible:
            self._pendientes.agregar(datos)
            return {**no_disponible("crm"), "en_cola": True}

    def actualizar_lead(self, lead_id: str, cambios: dict[str, Any]) -> dict[str, Any]:
        try:
            return {"disponible": True, "lead": self._crm.actualizar(lead_id, cambios)}
        except (ServicioNoDisponible, NoEncontrado):
            return no_disponible("crm")

    def ver_disponibilidad(self, dias: int = 7) -> dict[str, Any]:
        try:
            return {"disponible": True, "espacios": self._agenda.disponibilidad(dias)}
        except ServicioNoDisponible:
            return no_disponible("agenda")

    def agendar(self, lead_id: str, inicio: str, modalidad: str = "videollamada") -> dict[str, Any]:
        try:
            return {"disponible": True, "cita": self._agenda.agendar(lead_id, inicio, modalidad)}
        except Conflicto:
            return {"disponible": True, "error": "Ese horario acaba de ser tomado"}
        except ServicioNoDisponible:
            return no_disponible("agenda")

    def escalar_a_humano(self, lead_id: str, motivo: str) -> dict[str, Any]:
        try:
            self._crm.escalar(lead_id, motivo)
        except (ServicioNoDisponible, NoEncontrado):
            log.warning("no se pudo escalar en el CRM", extra={"datos": {"lead_id": lead_id}})
            return {**no_disponible("crm"), "escalado": False}
        return {"disponible": True, "escalado": True}

    @retry(
        retry=retry_if_exception_type(ServicioNoDisponible),
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=0.2, max=1),
        reraise=True,
    )
    def _registrar_con_reintentos(self, datos: dict[str, Any]) -> dict[str, Any]:
        return self._crm.registrar(datos)
