-- Agenda editable desde el panel: horario semanal y bloqueos (viajes, festivos).

-- Una fila por día y hora de inicio. Vacía = se usa el horario por defecto del código.
CREATE TABLE horario (
    dia_semana  INTEGER NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
    hora        INTEGER NOT NULL CHECK (hora BETWEEN 0 AND 23),
    PRIMARY KEY (dia_semana, hora)
);

CREATE TABLE bloqueos (
    id      TEXT PRIMARY KEY,
    desde   TEXT NOT NULL,
    hasta   TEXT NOT NULL,
    motivo  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX bloqueos_hasta ON bloqueos (hasta);

-- Marca si el horario ya se personalizó (para distinguir «vacío a propósito» de «sin configurar»).
CREATE TABLE ajustes (
    clave  TEXT PRIMARY KEY,
    valor  TEXT NOT NULL
);
