-- Contadores diarios para el tablero (conversaciones y mensajes por día y canal).
CREATE TABLE metricas_diarias (
    dia    TEXT NOT NULL,   -- AAAA-MM-DD en hora de Colombia
    clave  TEXT NOT NULL,   -- p. ej. «conversaciones:web»
    valor  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, clave)
);
