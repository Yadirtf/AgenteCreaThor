"""Punto de entrada: python -m operador."""

import logging
import socket

import uvicorn

from comun import logs
from operador.api import crear_app
from operador.autocuracion import Autocurador
from operador.casos_uso import Operador
from operador.config import Config
from operador.docker_api import ETIQUETA_PROYECTO, DockerApi

log = logging.getLogger("operador")


def _proyecto(docker: DockerApi, configurado: str) -> str:
    """El proyecto Compose se lee de las etiquetas del propio contenedor."""
    if configurado:
        return configurado
    propio = docker.inspeccionar(socket.gethostname())
    return str(propio["Config"]["Labels"][ETIQUETA_PROYECTO])


def main() -> None:
    c = Config()
    logs.configurar("ms-operador", c.nivel_log)
    docker = DockerApi(c.socket_docker)
    proyecto = _proyecto(docker, c.proyecto)
    log.info("operando el proyecto Compose %s", proyecto)
    operador = Operador(docker, proyecto)
    autocurador = Autocurador(operador, c.autocuracion_s) if c.autocuracion_s > 0 else None
    app = crear_app(operador, c.token_interno, autocurador)
    if autocurador is not None:
        autocurador.iniciar()
    uvicorn.run(app, host="0.0.0.0", port=c.puerto, log_config=None)  # noqa: S104


if __name__ == "__main__":
    main()
