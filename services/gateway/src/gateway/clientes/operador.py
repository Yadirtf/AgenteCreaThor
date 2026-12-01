"""Cliente del ms-operador (acciones de Docker en lista blanca)."""

from typing import Any

import httpx

from comun.http_util import CABECERA_TOKEN
from gateway.clientes.errores import ServicioNoDisponible


class AccionRechazada(ValueError):
    """El operador rechazó la acción (fuera de la lista blanca o sin contenedores)."""


class ClienteOperador:
    def __init__(
        self,
        url: str,
        token: str,
        timeout_s: float = 30.0,
        transporte: httpx.BaseTransport | None = None,
    ) -> None:
        # Reiniciar espera a que el contenedor se detenga: se da más margen que al resto.
        self._http = httpx.Client(
            base_url=url, timeout=timeout_s, headers={CABECERA_TOKEN: token}, transport=transporte
        )

    def servicios(self) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("GET", "/servicios")
        return resultado

    def autocuracion(self) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("GET", "/autocuracion")
        return resultado

    def ejecutar(self, servicio: str, accion: str) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir("POST", f"/servicios/{servicio}/{accion}")
        return resultado

    def escalar(self, servicio: str, replicas: int) -> dict[str, Any]:
        resultado: dict[str, Any] = self._pedir(
            "PUT", f"/servicios/{servicio}/replicas", json={"replicas": replicas}
        )
        return resultado

    def _pedir(self, metodo: str, ruta: str, **kwargs: Any) -> Any:
        try:
            r = self._http.request(metodo, ruta, **kwargs)
        except httpx.HTTPError as error:
            raise ServicioNoDisponible("operador") from error
        if r.status_code in {400, 403, 404, 422}:
            raise AccionRechazada(_detalle(r))
        if r.status_code >= 400:
            raise ServicioNoDisponible(f"operador ({_detalle(r)})")
        return r.json()


def _detalle(r: httpx.Response) -> str:
    try:
        detalle = r.json().get("detail", r.text)
    except ValueError:
        detalle = r.text
    return str(detalle)
