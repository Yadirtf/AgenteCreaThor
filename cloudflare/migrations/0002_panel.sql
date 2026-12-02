-- Panel de administración y página pública de la cotización.

-- Enlace público de la cotización: token aleatorio de 128 bits (no adivinable).
ALTER TABLE cotizaciones ADD COLUMN enlace TEXT;
ALTER TABLE cotizaciones ADD COLUMN servicio_nombre TEXT NOT NULL DEFAULT '';
ALTER TABLE cotizaciones ADD COLUMN advertencias TEXT NOT NULL DEFAULT '[]';
ALTER TABLE cotizaciones ADD COLUMN requiere_revision INTEGER NOT NULL DEFAULT 0;
UPDATE cotizaciones SET enlace = lower(hex(randomblob(16))) WHERE enlace IS NULL;
CREATE UNIQUE INDEX cotizaciones_enlace ON cotizaciones (enlace);
CREATE INDEX cotizaciones_lead ON cotizaciones (lead_id, creada_en);

-- Última actividad del lead: ordena la bandeja.
ALTER TABLE leads ADD COLUMN actualizado_en TEXT NOT NULL DEFAULT '';
UPDATE leads SET actualizado_en = creado_en WHERE actualizado_en = '';
CREATE INDEX leads_actividad ON leads (actualizado_en);
CREATE INDEX leads_etapa ON leads (etapa, actualizado_en);

-- Notas privadas del ingeniero sobre cada lead.
CREATE TABLE notas (
    id         TEXT PRIMARY KEY,
    lead_id    TEXT NOT NULL,
    texto      TEXT NOT NULL,
    creada_en  TEXT NOT NULL
);
CREATE INDEX notas_lead ON notas (lead_id, creada_en);
