"""Repositorio PostgreSQL (esquema ``catalogo``). Consultas parametrizadas: sin inyección SQL."""

from collections.abc import Iterable
from typing import Any

import psycopg
from psycopg.rows import dict_row

from catalogo.dominio import Servicio

_ESQUEMA = """
-- Crea el esquema solo si falta: así el usuario del servicio no necesita
-- permiso CREATE sobre la base cuando el esquema ya existe (init de Docker).
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'catalogo') THEN
        CREATE SCHEMA catalogo;
    END IF;
END $$;
CREATE TABLE IF NOT EXISTS catalogo.servicios (
    id                TEXT PRIMARY KEY,
    nombre            TEXT NOT NULL,
    descripcion       TEXT NOT NULL,
    categoria         TEXT NOT NULL,
    precio_base_cop   BIGINT NOT NULL CHECK (precio_base_cop > 0),
    semanas_estimadas INT NOT NULL CHECK (semanas_estimadas > 0),
    casos_de_uso      TEXT[] NOT NULL DEFAULT '{}'
);
"""

_COLUMNAS = "id, nombre, descripcion, categoria, precio_base_cop, semanas_estimadas, casos_de_uso"


class RepositorioPostgres:
    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    def migrar(self, semilla: Iterable[Servicio]) -> None:
        """Crea el esquema y carga la semilla solo si la tabla está vacía."""
        with psycopg.connect(self._dsn) as conn:
            conn.execute(_ESQUEMA)
            vacia = conn.execute("SELECT NOT EXISTS (SELECT 1 FROM catalogo.servicios)").fetchone()
            if vacia and vacia[0]:
                with conn.cursor() as cur:
                    cur.executemany(
                        f"INSERT INTO catalogo.servicios ({_COLUMNAS}) "  # noqa: S608
                        "VALUES (%s, %s, %s, %s, %s, %s, %s)",
                        [
                            (
                                s.id,
                                s.nombre,
                                s.descripcion,
                                s.categoria,
                                s.precio_base_cop,
                                s.semanas_estimadas,
                                list(s.casos_de_uso),
                            )
                            for s in semilla
                        ],
                    )

    def obtener(self, servicio_id: str) -> Servicio | None:
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            fila = conn.execute(
                f"SELECT {_COLUMNAS} FROM catalogo.servicios WHERE id = %s",  # noqa: S608
                (servicio_id,),
            ).fetchone()
        return _a_servicio(fila) if fila else None

    def listar(self) -> list[Servicio]:
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            filas = conn.execute(
                f"SELECT {_COLUMNAS} FROM catalogo.servicios ORDER BY precio_base_cop"  # noqa: S608
            ).fetchall()
        return [_a_servicio(f) for f in filas]


def _a_servicio(fila: dict[str, Any]) -> Servicio:
    return Servicio(**{**fila, "casos_de_uso": tuple(fila["casos_de_uso"])})
