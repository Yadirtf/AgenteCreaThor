-- Postventa: solicitudes de soporte desde el portal del proyecto y reseñas al terminar.
CREATE TABLE solicitudes (
    id             TEXT PRIMARY KEY,
    proyecto_id    TEXT NOT NULL,
    lead_id        TEXT NOT NULL,
    tipo           TEXT NOT NULL,                  -- fallo | cambio | duda
    texto          TEXT NOT NULL,
    urgente        INTEGER NOT NULL DEFAULT 0,
    estado         TEXT NOT NULL DEFAULT 'abierta', -- abierta | en_curso | resuelta
    respuesta      TEXT NOT NULL DEFAULT '',
    creada_en      TEXT NOT NULL,
    actualizada_en TEXT NOT NULL
);
CREATE INDEX solicitudes_proyecto ON solicitudes (proyecto_id, creada_en);
CREATE INDEX solicitudes_lead ON solicitudes (lead_id);

-- Una reseña por proyecto. Solo sale en el sitio si el cliente lo permite y tú la publicas.
CREATE TABLE resenas (
    proyecto_id       TEXT PRIMARY KEY,
    lead_id           TEXT NOT NULL,
    estrellas         INTEGER NOT NULL CHECK (estrellas BETWEEN 1 AND 5),
    texto             TEXT NOT NULL,
    autor             TEXT NOT NULL,
    negocio           TEXT NOT NULL DEFAULT '',
    permite_publicar  INTEGER NOT NULL DEFAULT 0,
    publicada         INTEGER NOT NULL DEFAULT 0,
    creada_en         TEXT NOT NULL
);
CREATE INDEX resenas_publicadas ON resenas (publicada, creada_en);
CREATE INDEX resenas_lead ON resenas (lead_id);
