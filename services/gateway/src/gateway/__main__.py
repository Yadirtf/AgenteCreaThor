"""Punto de entrada: python -m gateway."""

import logging

import uvicorn

from comun import logs
from gateway.admin.autenticacion import Autenticador
from gateway.admin.panel import PanelAdmin
from gateway.agente_llm.cliente import ClienteLLM
from gateway.agente_llm.conversador import Conversador
from gateway.agente_llm.ejecutor import Ejecutor
from gateway.agente_llm.enrutador import Enrutador
from gateway.api import crear_app
from gateway.clientes.grpc_servicios import ClienteCatalogo, ClienteCotizador
from gateway.clientes.http_servicios import ClienteAgenda, ClienteCrm, ClienteNotificaciones
from gateway.clientes.operador import ClienteOperador
from gateway.config import Config
from gateway.conversacion.contexto import Contexto
from gateway.conversacion.flujo import Flujo
from gateway.estado_sistema import EstadoSistema
from gateway.herramientas import Herramientas
from gateway.pendientes import ColaPendientes

log = logging.getLogger("gateway")


def _chat(c: Config, herramientas: Herramientas) -> Enrutador:
    flujo = Flujo(Contexto(herramientas))
    if not c.llm_api_key:
        log.info("chat en modo guiado (sin GATEWAY_LLM_API_KEY / OPENROUTER_API_KEY)")
        return Enrutador(flujo)
    log.info("chat con LLM", extra={"datos": {"modelo": c.llm_modelo}})
    cliente = ClienteLLM(c.llm_api_key, c.llm_modelo, c.llm_url, c.llm_timeout_s)
    return Enrutador(flujo, Conversador(cliente, Ejecutor(herramientas), c.nombre_asesora))


def _sondas(c: Config) -> dict[str, tuple[str, str]]:
    sondas = {
        "catalogo": ("grpc", c.catalogo_addr),
        "cotizador": ("grpc", c.cotizador_addr),
        "crm": ("http", f"{c.crm_url}/health"),
        "agenda": ("http", f"{c.agenda_url}/health"),
        "notificaciones": ("http", f"{c.notificaciones_url}/health"),
    }
    if c.redis_addr:
        sondas["redis"] = ("redis", c.redis_addr)
    if c.postgres_addr:
        sondas["postgres"] = ("tcp", c.postgres_addr)
    return sondas


def _admin(
    c: Config, estado: EstadoSistema, crm: ClienteCrm, agenda: ClienteAgenda
) -> tuple[PanelAdmin, Autenticador]:
    if not c.admin_clave:
        log.warning("panel admin deshabilitado: define ADMIN_CLAVE en .env")
    operador = ClienteOperador(c.operador_url, c.token_interno) if c.operador_url else None
    notificaciones = ClienteNotificaciones(c.notificaciones_url, c.token_interno, c.timeout_s * 5)
    panel = PanelAdmin(estado, crm, agenda, notificaciones, operador)
    return panel, Autenticador(c.admin_usuario, c.admin_clave, c.admin_horas_sesion)


def main() -> None:
    c = Config()
    logs.configurar("gateway", c.nivel_log)
    crm = ClienteCrm(c.crm_url, c.token_interno, c.timeout_s)
    pendientes = ColaPendientes(crm.registrar)
    pendientes.iniciar()
    agenda = ClienteAgenda(c.agenda_url, c.token_interno, c.timeout_s)
    herramientas = Herramientas(
        ClienteCatalogo(c.catalogo_addr, c.timeout_s),
        ClienteCotizador(c.cotizador_addr, c.timeout_s),
        crm,
        agenda,
        pendientes,
    )
    estado = EstadoSistema(
        _sondas(c),
        c.kafka_bootstrap,
        {
            "chat": "llm" if c.llm_api_key else "guiado",
            "avisos_url": f"{c.notificaciones_url}/health",
        },
    )
    app = crear_app(
        herramientas,
        _chat(c, herramientas),
        estado,
        [o.strip() for o in c.origenes_permitidos.split(",")],
        admin=_admin(c, estado, crm, agenda),
    )
    uvicorn.run(app, host="0.0.0.0", port=c.puerto, log_config=None)  # noqa: S104


if __name__ == "__main__":
    main()
