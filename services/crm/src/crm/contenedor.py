"""Ensamblado de dependencias (composición) según la configuración."""

from comun.eventos import Productor, ProductorEnMemoria
from comun.eventos.kafka_productor import ProductorKafka
from crm.adaptadores.memoria import RepositorioEnMemoria
from crm.adaptadores.postgres import RepositorioPostgres
from crm.calificacion import Calificador
from crm.casos_uso import Crm
from crm.config import Config
from crm.puertos import RepositorioLeads


def _repositorio(config: Config) -> RepositorioLeads:
    if not config.database_url:
        return RepositorioEnMemoria()
    repo = RepositorioPostgres(config.database_url)
    repo.migrar()
    return repo


def _productor(config: Config) -> Productor:
    return (
        ProductorKafka(config.kafka_bootstrap) if config.kafka_bootstrap else ProductorEnMemoria()
    )


def construir_crm(config: Config) -> Crm:
    return Crm(_repositorio(config), Calificador.desde_archivo(), _productor(config))
