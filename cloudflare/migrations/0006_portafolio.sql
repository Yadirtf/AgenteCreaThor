-- Casos de éxito que el ingeniero publica desde el panel.
CREATE TABLE portafolio (
    id          TEXT PRIMARY KEY,
    titulo      TEXT NOT NULL,
    sector      TEXT NOT NULL DEFAULT '',
    problema    TEXT NOT NULL DEFAULT '',
    solucion    TEXT NOT NULL DEFAULT '',
    resultado   TEXT NOT NULL DEFAULT '',
    enlace      TEXT NOT NULL DEFAULT '',
    publicado   INTEGER NOT NULL DEFAULT 0,
    orden       INTEGER NOT NULL DEFAULT 0
);
