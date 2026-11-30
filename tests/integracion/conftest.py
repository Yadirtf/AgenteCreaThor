"""Infraestructura real en contenedores efímeros (requiere Docker)."""

from collections.abc import Iterator

import pytest
from testcontainers.kafka import KafkaContainer
from testcontainers.postgres import PostgresContainer


@pytest.fixture(scope="session")
def dsn() -> Iterator[str]:
    with PostgresContainer("postgres:16-alpine", driver=None) as pg:
        yield pg.get_connection_url()


@pytest.fixture(scope="session")
def kafka() -> Iterator[str]:
    with KafkaContainer("confluentinc/cp-kafka:7.6.1").with_kraft() as k:
        yield k.get_bootstrap_server()
