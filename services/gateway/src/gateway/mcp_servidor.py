"""Servidor MCP: expone las herramientas a Hermes Agent (o a cualquier cliente MCP).

En Hermes (~/.hermes/config.yaml):

    mcp_servers:
      ventas:
        url: "http://localhost:8080/mcp/"
"""

from typing import Any

from mcp.server.fastmcp import FastMCP

from gateway.herramientas import Herramientas


def crear_mcp(h: Herramientas) -> FastMCP:
    mcp = FastMCP("ventas", stateless_http=True, streamable_http_path="/")

    @mcp.tool()
    def buscar_servicios(necesidad: str = "", presupuesto_max: int = 0) -> dict[str, Any]:
        """Busca servicios del catálogo que encajan con la necesidad del cliente."""
        return h.buscar_servicios(necesidad, presupuesto_max)

    @mcp.tool()
    def detalle_servicio(servicio_id: str) -> dict[str, Any]:
        """Detalle de un servicio: descripción, precio base y semanas estimadas."""
        return h.detalle_servicio(servicio_id)

    @mcp.tool()
    def cotizar(servicio_id: str, lead_id: str, requisitos: dict[str, str]) -> dict[str, Any]:
        """Precio orientativo calculado por el motor de reglas, con su explicación.
        requisitos admite: usuarios, integraciones, sedes, idiomas (números);
        pagos, diseno_personalizado, mantenimiento (si/no); urgencia (alta/normal)."""
        return h.cotizar(servicio_id, lead_id, requisitos)

    @mcp.tool()
    def registrar_lead(datos: dict[str, Any]) -> dict[str, Any]:
        """Registra al cliente. Requiere id, nombre y consentimiento_datos=true."""
        return h.registrar_lead(datos)

    @mcp.tool()
    def actualizar_lead(lead_id: str, cambios: dict[str, Any]) -> dict[str, Any]:
        """Actualiza teléfono, negocio, necesidad, presupuesto_cop, urgencia o es_decisor."""
        return h.actualizar_lead(lead_id, cambios)

    @mcp.tool()
    def ver_disponibilidad(dias: int = 7) -> dict[str, Any]:
        """Espacios libres del ingeniero en los próximos días (hora de Colombia)."""
        return h.ver_disponibilidad(dias)

    @mcp.tool()
    def agendar(lead_id: str, inicio: str, modalidad: str = "videollamada") -> dict[str, Any]:
        """Agenda una reunión en un espacio libre (inicio en formato ISO 8601)."""
        return h.agendar(lead_id, inicio, modalidad)

    @mcp.tool()
    def escalar_a_humano(lead_id: str, motivo: str) -> dict[str, Any]:
        """Avisa al ingeniero con prioridad alta para que atienda personalmente."""
        return h.escalar_a_humano(lead_id, motivo)

    return mcp
