"""Punto de entrada: python -m cotizador. Ensambla adaptadores según la configuración."""

import logging

from comun import logs
from comun.eventos import Productor, ProductorEnMemoria
from comun.eventos.kafka_productor import ProductorKafka
from cotizador.adaptadores.cache import CacheCatalogo, CacheEnMemoria, CacheRedis
from cotizador.adaptadores.catalogo_grpc import CatalogoGrpc, crear_breaker
from cotizador.adaptadores.catalogo_resiliente import CatalogoResiliente
from cotizador.adaptadores.repositorio import RepositorioEnMemoria, RepositorioPostgres
from cotizador.calculadora import Calculadora
from cotizador.casos_uso import Cotizador
from cotizador.config import Config
from cotizador.puertos import RepositorioCotizaciones
from cotizador.servidor import crear_servidor


def _repositorio(config: Config) -> RepositorioCotizaciones:
    if not config.database_url:
        return RepositorioEnMemoria()
    repo = RepositorioPostgres(config.database_url)
    repo.migrar()
    return repo


def _cache(config: Config) -> CacheCatalogo:
    return CacheRedis(config.redis_url) if config.redis_url else CacheEnMemoria()


def _productor(config: Config) -> Productor:
    return (
        ProductorKafka(config.kafka_bootstrap) if config.kafka_bootstrap else ProductorEnMemoria()
    )


def main() -> None:
    config = Config()
    logs.configurar("ms-cotizador", config.nivel_log)
    cliente = CatalogoGrpc(
        config.catalogo_addr, crear_breaker(config.breaker_fallos, config.breaker_reinicio_s)
    )
    cotizador = Cotizador(
        CatalogoResiliente(cliente, _cache(config)),
        Calculadora.desde_archivo(),
        _repositorio(config),
        _productor(config),
    )
    servidor, _ = crear_servidor(cotizador, f"[::]:{config.puerto}")
    servidor.start()
    logging.getLogger(__name__).info(
        "ms-cotizador escuchando", extra={"datos": {"puerto": config.puerto}}
    )
    servidor.wait_for_termination()


if __name__ == "__main__":
    main()
