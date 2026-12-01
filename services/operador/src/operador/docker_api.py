"""Adaptador de la Docker Engine API sobre el socket Unix (sin el CLI de Docker)."""

import json
from typing import Any

import httpx

ETIQUETA_PROYECTO = "com.docker.compose.project"


class ErrorDocker(RuntimeError):
    pass


class DockerApi:
    def __init__(
        self, socket: str = "/var/run/docker.sock", transporte: httpx.BaseTransport | None = None
    ) -> None:
        self._http = httpx.Client(
            base_url="http://docker/v1.43",
            transport=transporte or httpx.HTTPTransport(uds=socket),
            timeout=30.0,
        )

    def listar(self, proyecto: str) -> list[dict[str, Any]]:
        filtros = json.dumps({"label": [f"{ETIQUETA_PROYECTO}={proyecto}"]})
        datos: list[dict[str, Any]] = self._pedir(
            "GET", "/containers/json", params={"all": "1", "filters": filtros}
        ).json()
        return datos

    def inspeccionar(self, contenedor_id: str) -> dict[str, Any]:
        datos: dict[str, Any] = self._pedir("GET", f"/containers/{contenedor_id}/json").json()
        return datos

    def accion(self, contenedor_id: str, accion: str) -> None:
        params: dict[str, str] | None = {"t": "10"} if accion in {"restart", "stop"} else None
        if accion == "freeze":  # congela el proceso principal; el healthcheck sigue corriendo
            accion, params = "kill", {"signal": "SIGSTOP"}
        self._pedir("POST", f"/containers/{contenedor_id}/{accion}", params=params)

    def crear(self, nombre: str, especificacion: dict[str, Any]) -> str:
        r = self._pedir("POST", "/containers/create", params={"name": nombre}, json=especificacion)
        return str(r.json()["Id"])

    def eliminar(self, contenedor_id: str) -> None:
        self._pedir("DELETE", f"/containers/{contenedor_id}", params={"force": "1"})

    def _pedir(self, metodo: str, ruta: str, **kwargs: Any) -> httpx.Response:
        try:
            r = self._http.request(metodo, ruta, **kwargs)
        except httpx.HTTPError as error:
            raise ErrorDocker(f"Docker no responde: {error}") from error
        if r.status_code >= 400 and r.status_code != 304:  # 304: ya estaba en ese estado
            raise ErrorDocker(r.json().get("message", r.text) if r.content else str(r.status_code))
        return r
