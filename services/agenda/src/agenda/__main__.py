"""API REST: python -m agenda."""

import uvicorn

from agenda.adaptadores.memoria import RepositorioEnMemoria
from agenda.adaptadores.postgres import RepositorioPostgres
from agenda.api import crear_app
from agenda.casos_uso import Agenda
from agenda.config import Config
from agenda.puertos import RepositorioCitas
from comun import logs
from comun.eventos import Productor, ProductorEnMemoria
from comun.eventos.kafka_productor import ProductorKafka


def _repositorio(config: Config) -> RepositorioCitas:
    if not config.database_url:
        return RepositorioEnMemoria()
    repo = RepositorioPostgres(config.database_url)
    repo.migrar()
    return repo


def _productor(config: Config) -> Productor:
    return (
        ProductorKafka(config.kafka_bootstrap) if config.kafka_bootstrap else ProductorEnMemoria()
    )


def main() -> None:
    config = Config()
    logs.configurar("ms-agenda", config.nivel_log)
    app = crear_app(Agenda(_repositorio(config), _productor(config)), config.token_interno)
    uvicorn.run(app, host="0.0.0.0", port=config.puerto, log_config=None)  # noqa: S104


if __name__ == "__main__":
    main()
