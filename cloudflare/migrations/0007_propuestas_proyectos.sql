-- Propuesta formal (enlace privado /p/<token>) y proyecto con portal del cliente (/proyecto/<token>).

CREATE TABLE propuestas (
    id            TEXT PRIMARY KEY,
    lead_id       TEXT NOT NULL,
    enlace        TEXT NOT NULL UNIQUE,
    titulo        TEXT NOT NULL,
    resumen       TEXT NOT NULL DEFAULT '',
    alcance       TEXT NOT NULL DEFAULT '[]',   -- ["Inicio de sesión", …]
    hitos         TEXT NOT NULL DEFAULT '[]',   -- [{nombre, semanas, pago_pct}]
    valor_cop     INTEGER NOT NULL,
    semanas       INTEGER NOT NULL,
    validez_dias  INTEGER NOT NULL DEFAULT 15,
    condiciones   TEXT NOT NULL DEFAULT '',
    estado        TEXT NOT NULL DEFAULT 'borrador', -- borrador | enviada | aceptada | rechazada
    creada_en     TEXT NOT NULL,
    enviada_en    TEXT,
    vista_en      TEXT,
    respondida_en TEXT
);
CREATE INDEX propuestas_lead ON propuestas (lead_id, creada_en);

CREATE TABLE proyectos (
    id             TEXT PRIMARY KEY,
    lead_id        TEXT NOT NULL,
    propuesta_id   TEXT,
    enlace         TEXT NOT NULL UNIQUE,
    nombre         TEXT NOT NULL,
    estado         TEXT NOT NULL DEFAULT 'activo', -- activo | pausado | terminado
    hitos          TEXT NOT NULL DEFAULT '[]',     -- [{nombre, estado: pendiente|en_curso|listo, listo_en?}]
    novedades      TEXT NOT NULL DEFAULT '[]',     -- [{texto, en}] (lo más reciente primero)
    creado_en      TEXT NOT NULL,
    actualizado_en TEXT NOT NULL
);
CREATE INDEX proyectos_actividad ON proyectos (estado, actualizado_en);
CREATE INDEX proyectos_lead ON proyectos (lead_id);
