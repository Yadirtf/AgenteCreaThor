-- Catálogo editable desde el panel. Vacío = se usa servicios.yaml (semilla).
CREATE TABLE servicios (
    id                 TEXT PRIMARY KEY,
    nombre             TEXT NOT NULL,
    descripcion        TEXT NOT NULL,
    categoria          TEXT NOT NULL,
    precio_base_cop    INTEGER NOT NULL CHECK (precio_base_cop >= 0),
    semanas_estimadas  INTEGER NOT NULL CHECK (semanas_estimadas > 0),
    casos_de_uso       TEXT NOT NULL DEFAULT '[]',
    activo             INTEGER NOT NULL DEFAULT 1,
    orden              INTEGER NOT NULL DEFAULT 0
);
