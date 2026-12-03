-- Registro de acciones sensibles del panel (exportar o borrar datos personales, Ley 1581).
CREATE TABLE auditoria (
    id       TEXT PRIMARY KEY,
    accion   TEXT NOT NULL,
    detalle  TEXT NOT NULL DEFAULT '',
    en       TEXT NOT NULL
);
CREATE INDEX auditoria_en ON auditoria (en);
