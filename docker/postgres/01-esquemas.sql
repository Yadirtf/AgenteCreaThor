-- Un usuario por servicio, dueño solo de su esquema (ADR 0005).
-- Contraseñas de DESARROLLO: en producción vienen de un gestor de secretos.
CREATE ROLE catalogo LOGIN PASSWORD 'catalogo';
CREATE ROLE cotizador LOGIN PASSWORD 'cotizador';
CREATE ROLE crm LOGIN PASSWORD 'crm';
CREATE ROLE agenda LOGIN PASSWORD 'agenda';

CREATE SCHEMA catalogo AUTHORIZATION catalogo;
CREATE SCHEMA cotizaciones AUTHORIZATION cotizador;
CREATE SCHEMA crm AUTHORIZATION crm;
CREATE SCHEMA agenda AUTHORIZATION agenda;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
