"""Casos de uso del agente. Los usan igual el servidor MCP (Hermes) y la CLI `creathor-experto`."""

from typing import Any

from creathor_consola import catalogo
from creathor_consola.agenda import Agenda
from creathor_consola.calificador import calificar, motor_calificacion
from creathor_consola.cotizador import Requisitos, cotizar, motor_precios
from creathor_consola.documentos import guardar_cotizacion
from creathor_consola.rutas import carpeta_datos


class Herramientas:
    def __init__(self) -> None:
        self._datos = carpeta_datos()
        self._servicios = catalogo.cargar()
        self._precios = motor_precios()
        self._calificacion = motor_calificacion()
        self._agenda = Agenda(self._datos / "agenda.db")

    def listar_servicios(self, necesidad: str = "") -> dict[str, Any]:
        encontrados = catalogo.buscar(self._servicios, necesidad)
        return {"servicios": [s.a_dict() for s in encontrados]}

    def cotizar(self, servicio_id: str, cliente: str, req: Requisitos) -> dict[str, Any]:
        servicio = next((s for s in self._servicios if s.id == servicio_id), None)
        if servicio is None:
            ids = [s.id for s in self._servicios]
            return {"ok": False, "error": f"Servicio desconocido. Usa uno de: {ids}"}
        resultado = cotizar(self._precios, servicio, req)
        archivo = guardar_cotizacion(self._datos / "cotizaciones", cliente, resultado)
        return {"ok": True, **resultado, "archivo": str(archivo)}

    def calificar_cliente(
        self,
        presupuesto_cop: int,
        urgencia: str = "normal",
        es_decisor: bool = False,
        cotizado: bool = False,
        cita_agendada: bool = False,
        pidio_humano: bool = False,
    ) -> dict[str, Any]:
        hechos = {
            "presupuesto_cop": max(presupuesto_cop, 0),
            "urgencia": "alta" if urgencia.lower() in {"alta", "urgente"} else "normal",
            "es_decisor": es_decisor,
            "cotizado": cotizado,
            "cita_agendada": cita_agendada,
            "pidio_humano": pidio_humano,
        }
        return calificar(self._calificacion, hechos)

    def ver_disponibilidad(self, dias: int = 7) -> dict[str, Any]:
        return {"zona_horaria": "America/Bogota", "libres": self._agenda.libres(dias)}

    def agendar_reunion(
        self, inicio: str, cliente: str, contacto: str, motivo: str
    ) -> dict[str, Any]:
        try:
            return self._agenda.agendar(inicio, cliente, contacto, motivo)
        except ValueError:
            return {
                "ok": False,
                "error": "Fecha inválida. Usa ISO, p. ej. 2026-12-07T09:00:00-05:00",
            }

    def ver_citas(self) -> dict[str, Any]:
        return {"citas": self._agenda.citas()}
