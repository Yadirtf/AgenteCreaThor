"""Punto de entrada: python -m operador."""

import logging
import socket

from comun import logs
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
    log.info("vigilando el proyecto Compose %s", proyecto)
    Autocurador(Operador(docker, proyecto), c.autocuracion_s).vigilar()


if __name__ == "__main__":
    main()
