-- Esquema de CreaThor en D1 (SQLite). Reemplaza los esquemas por servicio de PostgreSQL.
-- Las fechas se guardan como texto ISO 8601 en UTC; los instantes de control, en milisegundos.

CREATE TABLE leads (
    id                  TEXT PRIMARY KEY,
    nombre              TEXT NOT NULL,
    canal               TEXT NOT NULL DEFAULT 'web',
    telefono            TEXT NOT NULL DEFAULT '',
    negocio             TEXT NOT NULL DEFAULT '',
    necesidad           TEXT NOT NULL DEFAULT '',
    presupuesto_cop     INTEGER NOT NULL DEFAULT 0,
    urgencia            TEXT NOT NULL DEFAULT 'normal',
    es_decisor          INTEGER NOT NULL DEFAULT 0,
    consentimiento      INTEGER NOT NULL DEFAULT 0,
    etapa               TEXT NOT NULL DEFAULT 'nuevo',
    puntaje             INTEGER NOT NULL DEFAULT 0,
    calificado          INTEGER NOT NULL DEFAULT 0,
    prioridad           TEXT NOT NULL DEFAULT 'normal',
    explicacion         TEXT NOT NULL DEFAULT '[]',
    ultima_cotizacion   TEXT NOT NULL DEFAULT '{}',
    pidio_humano        INTEGER NOT NULL DEFAULT 0,
    creado_en           TEXT NOT NULL
);
CREATE INDEX leads_creado ON leads (creado_en);

CREATE TABLE cotizaciones (
    id                TEXT PRIMARY KEY,
    lead_id           TEXT NOT NULL,
    servicio_id       TEXT NOT NULL,
    precio_min_cop    INTEGER NOT NULL,
    precio_max_cop    INTEGER NOT NULL,
    semanas           INTEGER NOT NULL,
    reglas_aplicadas  TEXT NOT NULL,
    creada_en         TEXT NOT NULL
);

CREATE TABLE citas (
    id         TEXT PRIMARY KEY,
    lead_id    TEXT NOT NULL,
    inicio     TEXT NOT NULL,
    modalidad  TEXT NOT NULL,
    estado     TEXT NOT NULL,
    notas      TEXT NOT NULL DEFAULT ''
);
-- La base de datos es el árbitro: nunca dos citas activas a la misma hora.
CREATE UNIQUE INDEX citas_inicio_activa ON citas (inicio) WHERE estado = 'agendada';
CREATE INDEX citas_lead ON citas (lead_id);

-- Conversaciones del chat (web, Telegram, WhatsApp). Reemplaza el almacén en memoria.
CREATE TABLE sesiones (
    id           TEXT PRIMARY KEY,
    datos        TEXT NOT NULL,
    actualizada  INTEGER NOT NULL
);

-- Consumidor idempotente: un evento ya avisado no se vuelve a enviar (antes en Redis).
CREATE TABLE eventos_procesados (
    id            TEXT PRIMARY KEY,
    procesado_en  INTEGER NOT NULL
);

-- Recordatorios a los leads que cotizaron y no agendaron (antes un ZSET de Redis).
CREATE TABLE seguimientos (
    lead_id   TEXT PRIMARY KEY,
    vence_en  INTEGER NOT NULL,
    datos     TEXT NOT NULL,
    intento   INTEGER NOT NULL
);
CREATE INDEX seguimientos_vence ON seguimientos (vence_en);

-- Contadores por ventana de tiempo (límite de mensajes por IP y tope diario del LLM).
CREATE TABLE contadores (
    clave   TEXT PRIMARY KEY,
    cuenta  INTEGER NOT NULL,
    vence   INTEGER NOT NULL
);
