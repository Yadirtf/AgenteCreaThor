"""Caso de uso del panel admin: reúne el estado en vivo y ejecuta acciones auditadas."""

from collections.abc import Callable
from typing import Any, Protocol

from gateway.admin import topologia
from gateway.admin.auditoria import Auditoria
from gateway.clientes.errores import Conflicto, NoEncontrado, ServicioNoDisponible
from gateway.clientes.operador import AccionRechazada, ClienteOperador
from gateway.estado_sistema import EstadoSistema


class Crm(Protocol):
    def listar(self) -> list[dict[str, Any]]: ...


class Agenda(Protocol):
    def proximas(self, limite: int = 50) -> list[dict[str, Any]]: ...

    def cancelar(self, cita_id: str) -> dict[str, Any]: ...


class Notificaciones(Protocol):
    def probar_telegram(self) -> dict[str, Any]: ...


class ErrorAccion(RuntimeError):
    """La acción no se pudo hacer; el mensaje es apto para mostrarlo en el panel."""


class PanelAdmin:
    def __init__(
        self,
        estado: EstadoSistema,
        crm: Crm,
        agenda: Agenda,
        notificaciones: Notificaciones,
        operador: ClienteOperador | None,
        auditoria: Auditoria | None = None,
    ) -> None:
        self._estado = estado
        self._crm = crm
        self._agenda = agenda
        self._notificaciones = notificaciones
        self._operador = operador
        self.auditoria = auditoria or Auditoria()

    def vista(self) -> dict[str, Any]:
        """Todo lo que el diagrama necesita en una sola consulta."""
        return {
            "topologia": topologia.como_dict(),
            "estado": self._estado.consultar(),
            "docker": self._docker(),
        }

    def bitacora(self) -> list[dict[str, Any]]:
        """Acciones de personas y reinicios automáticos del operador, de la más reciente."""
        automaticas = [
            {
                "fecha": a["fecha"],
                "usuario": "autocuración",
                "accion": f"reiniciar {a['contenedor']} (no respondía)",
                "resultado": a["resultado"],
                "exito": a["exito"],
            }
            for a in self._autocuracion().get("historial", [])
        ]
        registros = [*self.auditoria.recientes(), *automaticas]
        return sorted(registros, key=lambda r: str(r["fecha"]), reverse=True)

    def leads(self) -> list[dict[str, Any]]:
        return _consultar(self._crm.listar)

    def citas(self) -> list[dict[str, Any]]:
        return _consultar(self._agenda.proximas)

    def cancelar_cita(self, usuario: str, cita_id: str) -> dict[str, Any]:
        return self._auditar(usuario, f"cancelar cita {cita_id}",
                             lambda: self._agenda.cancelar(cita_id))  # fmt: skip

    def probar_telegram(self, usuario: str) -> dict[str, Any]:
        resultado = self._auditar(usuario, "probar Telegram", self._notificaciones.probar_telegram)
        if not resultado.get("exito"):
            self.auditoria.registrar(usuario, "probar Telegram", "falló el envío", False)
        return resultado

    def accion(self, usuario: str, servicio: str, accion: str) -> dict[str, Any]:
        operador = self._exigir_operador()
        return self._auditar(usuario, f"{accion} {servicio}",
                             lambda: operador.ejecutar(servicio, accion))  # fmt: skip

    def escalar(self, usuario: str, servicio: str, replicas: int) -> dict[str, Any]:
        operador = self._exigir_operador()
        return self._auditar(usuario, f"escalar {servicio} a {replicas}",
                             lambda: operador.escalar(servicio, replicas))  # fmt: skip

    def _docker(self) -> dict[str, Any]:
        if self._operador is None:
            return {"disponible": False, "motivo": "operador no configurado"}
        try:
            servicios = self._operador.servicios()
        except (ServicioNoDisponible, AccionRechazada) as error:
            return {"disponible": False, "motivo": str(error)}
        curacion = self._autocuracion()
        return {
            "disponible": True,
            "servicios": servicios,
            "autocuracion": {
                "activa": bool(curacion.get("activa")),
                "reinicios": len(curacion.get("historial", [])),
            },
        }

    def _autocuracion(self) -> dict[str, Any]:
        if self._operador is None:
            return {}
        try:
            return self._operador.autocuracion()
        except (ServicioNoDisponible, AccionRechazada):
            return {}

    def _exigir_operador(self) -> ClienteOperador:
        if self._operador is None:
            raise ErrorAccion("Acciones de Docker deshabilitadas: falta el servicio operador")
        return self._operador

    def _auditar(
        self, usuario: str, accion: str, funcion: Callable[[], dict[str, Any]]
    ) -> dict[str, Any]:
        try:
            resultado = funcion()
        except (AccionRechazada, Conflicto) as error:
            self.auditoria.registrar(usuario, accion, str(error), False)
            raise ErrorAccion(str(error)) from error
        except NoEncontrado as error:
            self.auditoria.registrar(usuario, accion, "no encontrado", False)
            raise ErrorAccion(f"No encontrado: {error}") from error
        except ServicioNoDisponible as error:
            self.auditoria.registrar(usuario, accion, str(error), False)
            raise ErrorAccion(f"{error}. Revisa que esté en línea.") from error
        self.auditoria.registrar(usuario, accion, "ok", True)
        return resultado


def _consultar(funcion: Callable[[], list[dict[str, Any]]]) -> list[dict[str, Any]]:
    try:
        return funcion()
    except ServicioNoDisponible as error:
        raise ErrorAccion(f"{error}. Revisa que esté en línea.") from error
