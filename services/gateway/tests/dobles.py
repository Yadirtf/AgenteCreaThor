"""Dobles de prueba de los clientes de microservicios."""

from typing import Any

from gateway.clientes.errores import Conflicto, ServicioNoDisponible
from gateway.herramientas import Herramientas
from gateway.pendientes import ColaPendientes

SERVICIOS: list[dict[str, Any]] = [
    {
        "id": "hotelos",
        "nombre": "HotelOS",
        "descripcion": "Gestión hotelera.",
        "categoria": "software",
        "precio_base_cop": 3_500_000,
        "semanas_estimadas": 6,
        "casos_de_uso": ["hotel"],
    },
    {
        "id": "landing-ia",
        "nombre": "Landing page con IA",
        "descripcion": "Web.",
        "categoria": "web",
        "precio_base_cop": 1_200_000,
        "semanas_estimadas": 2,
        "casos_de_uso": ["tienda"],
    },
]


class Falso:
    caido = False

    def _revisar(self) -> None:
        if self.caido:
            raise ServicioNoDisponible(type(self).__name__)


class CatalogoFalso(Falso):
    def buscar(self, palabra_clave: str = "", presupuesto_max: int = 0) -> list[dict[str, Any]]:
        self._revisar()
        return [s for s in SERVICIOS if palabra_clave in str(s["casos_de_uso"])] or (
            SERVICIOS if not palabra_clave else []
        )

    def obtener(self, servicio_id: str) -> dict[str, Any]:
        self._revisar()
        return next(s for s in SERVICIOS if s["id"] == servicio_id)


class CotizadorFalso(Falso):
    def cotizar(self, servicio_id: str, lead_id: str, requisitos: dict[str, str]) -> dict[str, Any]:
        self._revisar()
        self.requisitos = requisitos
        return {
            "id": "C-1", "servicio": "HotelOS", "precio_min_cop": 4_200_000,
            "precio_max_cop": 5_040_000, "semanas_estimadas": 7,
            "reglas_aplicadas": ["P01: +20 % por pasarela"], "catalogo_en_cache": False,
        }  # fmt: skip


class CrmFalso(Falso):
    def __init__(self) -> None:
        self.leads: dict[str, dict[str, Any]] = {}
        self.escalados: list[str] = []

    def registrar(self, lead: dict[str, Any]) -> dict[str, Any]:
        self._revisar()
        self.leads[lead["id"]] = lead
        return lead

    def actualizar(self, lead_id: str, cambios: dict[str, Any]) -> dict[str, Any]:
        self._revisar()
        self.leads[lead_id].update(cambios)
        return self.leads[lead_id]

    def escalar(self, lead_id: str, motivo: str) -> dict[str, Any]:
        self._revisar()
        self.escalados.append(motivo)
        return {}


class AgendaFalsa(Falso):
    tomado = False

    def disponibilidad(self, dias: int = 7) -> list[dict[str, Any]]:
        self._revisar()
        return [{"inicio": "2026-12-01T09:00:00-05:00", "etiqueta": "martes 1/12 · 9:00 a. m."}]

    def agendar(self, lead_id: str, inicio: str, modalidad: str) -> dict[str, Any]:
        self._revisar()
        if self.tomado:
            raise Conflicto("tomado")
        return {"id": "A-1", "inicio": inicio}


class Sistema:
    def __init__(self) -> None:
        self.catalogo = CatalogoFalso()
        self.cotizador = CotizadorFalso()
        self.crm = CrmFalso()
        self.agenda = AgendaFalsa()
        self.pendientes = ColaPendientes(self.crm.registrar)
        self.herramientas = Herramientas(
            self.catalogo,
            self.cotizador,
            self.crm,
            self.agenda,
            self.pendientes,  # type: ignore[arg-type]
        )
