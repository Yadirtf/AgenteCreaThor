"""Persistencia de cotizaciones: en memoria y PostgreSQL (esquema ``cotizaciones``)."""

import json

import psycopg

from cotizador.dominio import Cotizacion

_ESQUEMA = """
-- Crea el esquema solo si falta: así el usuario del servicio no necesita
-- permiso CREATE sobre la base cuando el esquema ya existe (init de Docker).
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cotizaciones') THEN
        CREATE SCHEMA cotizaciones;
    END IF;
END $$;
CREATE TABLE IF NOT EXISTS cotizaciones.cotizaciones (
    id               TEXT PRIMARY KEY,
    lead_id          TEXT NOT NULL,
    servicio_id      TEXT NOT NULL,
    precio_min_cop   BIGINT NOT NULL,
    precio_max_cop   BIGINT NOT NULL,
    semanas          INT NOT NULL,
    reglas_aplicadas JSONB NOT NULL,
    en_cache         BOOLEAN NOT NULL,
    creada_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""


class RepositorioEnMemoria:
    def __init__(self) -> None:
        self.cotizaciones: dict[str, Cotizacion] = {}

    def guardar(self, cotizacion: Cotizacion) -> None:
        self.cotizaciones[cotizacion.id] = cotizacion


class RepositorioPostgres:
    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    def migrar(self) -> None:
        with psycopg.connect(self._dsn) as conn:
            conn.execute(_ESQUEMA)

    def guardar(self, c: Cotizacion) -> None:
        with psycopg.connect(self._dsn, connect_timeout=2) as conn:
            conn.execute(
                "INSERT INTO cotizaciones.cotizaciones (id, lead_id, servicio_id, precio_min_cop,"
                " precio_max_cop, semanas, reglas_aplicadas, en_cache)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    c.id,
                    c.lead_id,
                    c.servicio_id,
                    c.precio_min_cop,
                    c.precio_max_cop,
                    c.semanas_estimadas,
                    json.dumps(list(c.reglas_aplicadas), ensure_ascii=False),
                    c.catalogo_en_cache,
                ),
            )
