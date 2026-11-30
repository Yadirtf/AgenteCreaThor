"""Punto de entrada: python -m catalogo."""

import logging

from catalogo.adaptadores.memoria import RepositorioEnMemoria
from catalogo.adaptadores.postgres import RepositorioPostgres
from catalogo.casos_uso import Catalogo
from catalogo.config import Config
from catalogo.puertos import RepositorioCatalogo
from catalogo.semilla import cargar_semilla
from catalogo.servidor import crear_servidor
from comun import logs


def construir_repositorio(config: Config) -> RepositorioCatalogo:
    semilla = cargar_semilla()
    if not config.database_url:
        return RepositorioEnMemoria(semilla)
    repo = RepositorioPostgres(config.database_url)
    repo.migrar(semilla)
    return repo


def main() -> None:
    config = Config()
    logs.configurar("ms-catalogo", config.nivel_log)
    servidor, _ = crear_servidor(Catalogo(construir_repositorio(config)), f"[::]:{config.puerto}")
    servidor.start()
    logging.getLogger(__name__).info(
        "ms-catalogo escuchando", extra={"datos": {"puerto": config.puerto}}
    )
    servidor.wait_for_termination()


if __name__ == "__main__":
    main()
