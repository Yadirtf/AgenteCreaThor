"""Clientes REST de CRM y agenda con token interno y correlation_id."""

from typing import Any

import httpx

from comun import correlacion
from comun.http_util import CABECERA_TOKEN
from gateway.clientes.errores import Conflicto, NoEncontrado, ServicioNoDisponible


class _ClienteRest:
    nombre = "servicio"

    def __init__(self, url: str, token: str, timeout_s: float) -> None:
        self._http = httpx.Client(base_url=url, timeout=timeout_s, headers={CABECERA_TOKEN: token})

    def _pedir(self, metodo: str, ruta: str, **kwargs: Any) -> Any:
        try:
            r = self._http.request(
                metodo, ruta, headers={correlacion.CABECERA: correlacion.obtener()}, **kwargs
            )
        except httpx.HTTPError as error:
            raise ServicioNoDisponible(self.nombre) from error
        if r.status_code == 404:
            raise NoEncontrado(ruta)
        if r.status_code == 409:
            raise Conflicto(r.json().get("detail", "conflicto"))
        if r.status_code >= 500:
            raise ServicioNoDisponible(self.nombre)
        r.raise_for_status()
        return r.json()


class ClienteCrm(_ClienteRest):
    nombre = "crm"

    def listar(self) -> list[dict[str, Any]]:
        resultado: list[dict[str, Any]] = self._pedir("GET", "/leads")
        return resultado

    def registrar(self, lead: dict[str, Any]) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("POST", "/leads", json=lead)
        return resultado

    def actualizar(self, lead_id: str, cambios: dict[str, Any]) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("PATCH", f"/leads/{lead_id}", json=cambios)
        return resultado

    def escalar(self, lead_id: str, motivo: str) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir(
            "POST", f"/leads/{lead_id}/escalar", json={"motivo": motivo}
        )
        return resultado


class ClienteAgenda(_ClienteRest):
    nombre = "agenda"

    def disponibilidad(self, dias: int = 7) -> list[dict[str, Any]]:
        resultado: list[dict[str, Any]] = self._pedir(
            "GET", "/disponibilidad", params={"dias": dias}
        )
        return resultado

    def agendar(self, lead_id: str, inicio: str, modalidad: str) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir(
            "POST", "/citas", json={"lead_id": lead_id, "inicio": inicio, "modalidad": modalidad}
        )
        return resultado

    def proximas(self, limite: int = 50) -> list[dict[str, Any]]:
        resultado: list[dict[str, Any]] = self._pedir("GET", "/citas", params={"limite": limite})
        return resultado

    def cancelar(self, cita_id: str) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("DELETE", f"/citas/{cita_id}")
        return resultado


class ClienteNotificaciones(_ClienteRest):
    nombre = "notificaciones"

    def probar_telegram(self) -> dict[str, Any]:
        """Envía un mensaje de prueba; notificaciones responde con el diagnóstico."""
        resultado: dict[str, Any] = self._pedir("POST", "/probar-telegram")
        return resultado
