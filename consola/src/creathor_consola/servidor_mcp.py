"""Servidor MCP por stdio: Hermes Agent lo arranca y usa estas herramientas.

En ~/.hermes/config.yaml:

    mcp_servers:
      creathor:
        command: "/ruta/AgenteCreaThor/.venv/bin/creathor-mcp"
"""

from typing import Any

from mcp.server.fastmcp import FastMCP

from creathor_consola.cotizador import Requisitos
from creathor_consola.herramientas import Herramientas


def crear_servidor(h: Herramientas) -> FastMCP:
    mcp = FastMCP("creathor")

    @mcp.tool()
    def listar_servicios(necesidad: str = "") -> dict[str, Any]:
        """Servicios de CreaThor, ordenados según la necesidad del cliente (texto libre)."""
        return h.listar_servicios(necesidad)

    @mcp.tool()
    def cotizar(
        servicio_id: str,
        cliente: str,
        usuarios: int = 0,
        integraciones: int = 0,
        sedes: int = 1,
        idiomas: int = 1,
        pagos: bool = False,
        diseno_personalizado: bool = False,
        mantenimiento: bool = False,
        urgencia: str = "normal",
    ) -> dict[str, Any]:
        """Precio orientativo calculado por el SISTEMA EXPERTO (motor de inferencia con
        encadenamiento hacia adelante sobre reglas_precio.yaml). Devuelve el rango en COP,
        las semanas, la traza de reglas disparadas y el archivo .md de la cotización.
        urgencia: 'alta' o 'normal'. Nunca inventes precios: usa siempre esta herramienta."""
        req = Requisitos(
            usuarios,
            integraciones,
            sedes,
            idiomas,
            pagos,
            diseno_personalizado,
            mantenimiento,
            urgencia,
        )
        return h.cotizar(servicio_id, cliente, req)

    @mcp.tool()
    def calificar_cliente(
        presupuesto_cop: int,
        urgencia: str = "normal",
        es_decisor: bool = False,
        cotizado: bool = False,
        cita_agendada: bool = False,
        pidio_humano: bool = False,
    ) -> dict[str, Any]:
        """Puntaje 0-100 del cliente con reglas_calificacion.yaml, con la traza de reglas."""
        return h.calificar_cliente(
            presupuesto_cop, urgencia, es_decisor, cotizado, cita_agendada, pidio_humano
        )

    @mcp.tool()
    def ver_disponibilidad(dias: int = 7) -> dict[str, Any]:
        """Horarios libres del ingeniero (citas de 1 hora, hora de Bogotá)."""
        return h.ver_disponibilidad(dias)

    @mcp.tool()
    def agendar_reunion(inicio: str, cliente: str, contacto: str, motivo: str) -> dict[str, Any]:
        """Agenda una reunión. inicio: uno de los horarios ISO de ver_disponibilidad."""
        return h.agendar_reunion(inicio, cliente, contacto, motivo)

    @mcp.tool()
    def ver_citas() -> dict[str, Any]:
        """Citas ya agendadas."""
        return h.ver_citas()

    return mcp


def main() -> None:
    crear_servidor(Herramientas()).run()  # transporte stdio


if __name__ == "__main__":
    main()
