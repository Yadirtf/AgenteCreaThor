"""Repositorio PostgreSQL (esquema ``crm``). El lead se guarda como documento JSONB."""

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from crm.adaptadores.serializacion import a_json, desde_json
from crm.dominio import Lead

_ESQUEMA = """
-- Crea el esquema solo si falta: así el usuario del servicio no necesita
-- permiso CREATE sobre la base cuando el esquema ya existe (init de Docker).
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'crm') THEN
        CREATE SCHEMA crm;
    END IF;
END $$;
CREATE TABLE IF NOT EXISTS crm.leads (
    id             TEXT PRIMARY KEY,
    datos          JSONB NOT NULL,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""


class RepositorioPostgres:
    def __init__(self, dsn: str) -> None:
        self._pool = ConnectionPool(dsn, min_size=1, max_size=5, open=True)

    def migrar(self) -> None:
        with self._pool.connection() as conn:
            conn.execute(_ESQUEMA)

    def obtener(self, lead_id: str) -> Lead | None:
        with self._pool.connection() as conn:
            fila = conn.execute("SELECT datos FROM crm.leads WHERE id = %s", (lead_id,)).fetchone()
        return desde_json(fila[0]) if fila else None

    def guardar(self, lead: Lead) -> None:
        with self._pool.connection() as conn:
            conn.execute(
                "INSERT INTO crm.leads (id, datos) VALUES (%s, %s) "
                "ON CONFLICT (id) DO UPDATE SET datos = EXCLUDED.datos, actualizado_en = now()",
                (lead.id, Jsonb(a_json(lead))),
            )

    def listar(self, limite: int = 100) -> list[Lead]:
        with self._pool.connection() as conn:
            filas = conn.execute(
                "SELECT datos FROM crm.leads ORDER BY actualizado_en DESC LIMIT %s", (limite,)
            ).fetchall()
        return [desde_json(f[0]) for f in filas]
