"""Repositorio PostgreSQL (esquema ``agenda``).

Un índice único parcial impide dos citas activas a la misma hora, incluso con
varias instancias del servicio en paralelo (la base de datos es el árbitro).
"""

from datetime import datetime
from typing import Any

from psycopg import errors
from psycopg_pool import ConnectionPool

from agenda.dominio import Cita, EstadoCita, HorarioOcupado, Modalidad

_ESQUEMA = """
-- Crea el esquema solo si falta: así el usuario del servicio no necesita
-- permiso CREATE sobre la base cuando el esquema ya existe (init de Docker).
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'agenda') THEN
        CREATE SCHEMA agenda;
    END IF;
END $$;
CREATE TABLE IF NOT EXISTS agenda.citas (
    id        TEXT PRIMARY KEY,
    lead_id   TEXT NOT NULL,
    inicio    TIMESTAMPTZ NOT NULL,
    modalidad TEXT NOT NULL,
    estado    TEXT NOT NULL,
    notas     TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS citas_inicio_activa
    ON agenda.citas (inicio) WHERE estado = 'agendada';
"""
_COLUMNAS = "id, lead_id, inicio, modalidad, estado, notas"


class RepositorioPostgres:
    def __init__(self, dsn: str) -> None:
        self._pool = ConnectionPool(dsn, min_size=1, max_size=5, open=True)

    def migrar(self) -> None:
        with self._pool.connection() as conn:
            conn.execute(_ESQUEMA)

    def reservar(self, cita: Cita) -> None:
        try:
            with self._pool.connection() as conn:
                conn.execute(
                    f"INSERT INTO agenda.citas ({_COLUMNAS}) VALUES (%s, %s, %s, %s, %s, %s)",  # noqa: S608
                    _fila(cita),
                )
        except errors.UniqueViolation as error:
            raise HorarioOcupado(cita.inicio.isoformat()) from error

    def actualizar(self, cita: Cita) -> None:
        with self._pool.connection() as conn:
            conn.execute(
                "UPDATE agenda.citas SET estado = %s, notas = %s WHERE id = %s",
                (cita.estado.value, cita.notas, cita.id),
            )

    def obtener(self, cita_id: str) -> Cita | None:
        with self._pool.connection() as conn:
            fila = conn.execute(
                f"SELECT {_COLUMNAS} FROM agenda.citas WHERE id = %s",  # noqa: S608
                (cita_id,),
            ).fetchone()
        return _cita(fila) if fila else None

    def ocupados(self, desde: datetime, hasta: datetime) -> list[datetime]:
        with self._pool.connection() as conn:
            filas = conn.execute(
                "SELECT inicio FROM agenda.citas"
                " WHERE estado = 'agendada' AND inicio BETWEEN %s AND %s",
                (desde, hasta),
            ).fetchall()
        return [f[0] for f in filas]

    def por_lead(self, lead_id: str) -> list[Cita]:
        with self._pool.connection() as conn:
            filas = conn.execute(
                f"SELECT {_COLUMNAS} FROM agenda.citas WHERE lead_id = %s ORDER BY inicio",  # noqa: S608
                (lead_id,),
            ).fetchall()
        return [_cita(f) for f in filas]

    def desde(self, inicio: datetime, limite: int) -> list[Cita]:
        with self._pool.connection() as conn:
            filas = conn.execute(
                f"SELECT {_COLUMNAS} FROM agenda.citas WHERE inicio >= %s"  # noqa: S608
                " ORDER BY inicio LIMIT %s",
                (inicio, limite),
            ).fetchall()
        return [_cita(f) for f in filas]


def _fila(c: Cita) -> tuple[Any, ...]:
    return (c.id, c.lead_id, c.inicio, c.modalidad.value, c.estado.value, c.notas)


def _cita(f: tuple[Any, ...]) -> Cita:
    return Cita(f[0], f[1], f[2], Modalidad(f[3]), EstadoCita(f[4]), f[5])
