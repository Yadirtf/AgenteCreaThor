"""Ejecuta las herramientas que pide el LLM, atadas a la sesión del cliente.

Aquí viven las salvaguardas que no dependen del modelo: consentimiento antes de
guardar datos, cliente registrado antes de cotizar o agendar, y lista blanca de
requisitos (el motor de reglas decide el precio, no el LLM).
"""

import json
import logging
from typing import Any

from gateway.conversacion.sesion import Sesion
from gateway.herramientas import Herramientas

log = logging.getLogger(__name__)

_CAMPOS_LEAD = ("telefono", "negocio", "necesidad", "presupuesto_cop", "urgencia", "es_decisor")
_REQUISITOS = (
    "usuarios", "integraciones", "sedes", "idiomas",
    "pagos", "diseno_personalizado", "mantenimiento", "urgencia",
)  # fmt: skip
_SIN_REGISTRO = {
    "error": "Primero pide el consentimiento de datos y registra al cliente con registrar_cliente."
}


def _a_texto(valor: Any) -> str:
    if isinstance(valor, bool):
        return "si" if valor else "no"
    return str(valor)


class Ejecutor:
    def __init__(self, herramientas: Herramientas) -> None:
        self._h = herramientas

    def ejecutar(self, sesion: Sesion, nombre: str, argumentos: str) -> dict[str, Any]:
        try:
            args = json.loads(argumentos or "{}")
            if not isinstance(args, dict):
                raise ValueError("argumentos no son un objeto")
        except ValueError:
            return {"error": "Argumentos inválidos: envía un objeto JSON."}
        metodo = getattr(self, f"_{nombre}", None)
        if metodo is None or nombre.startswith("_"):
            return {"error": f"Herramienta desconocida: {nombre}"}
        log.info("herramienta del agente", extra={"datos": {"herramienta": nombre}})
        try:
            resultado: dict[str, Any] = metodo(sesion, args)
        except (KeyError, TypeError, ValueError) as error:
            return {"error": f"Argumentos inválidos: {error}"}
        except Exception:  # un 4xx inesperado no debe tumbar la conversación
            log.exception("fallo ejecutando herramienta", extra={"datos": {"herramienta": nombre}})
            return {"error": "No se pudo completar; ofrece otra opción o escalar a Yadir."}
        return resultado

    def _buscar_servicios(self, _: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        return self._h.buscar_servicios(str(a.get("necesidad", ""))[:100])

    def _detalle_servicio(self, _: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        return self._h.detalle_servicio(str(a["servicio_id"]))

    def _registrar_cliente(self, sesion: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        if a.get("consentimiento_datos") is not True and not sesion.datos.get("consentimiento"):
            return {"error": "El cliente no ha aceptado el tratamiento de datos; pídeselo antes."}
        sesion.datos["consentimiento"] = True
        datos = {k: a[k] for k in _CAMPOS_LEAD if a.get(k) not in (None, "")}
        if sesion.datos.get("telefono") and not datos.get("telefono"):
            datos["telefono"] = sesion.datos["telefono"]  # WhatsApp ya trae el número
        if sesion.datos.get("registrado"):
            if a.get("nombre"):
                datos["nombre"] = str(a["nombre"])[:120]
            return self._h.actualizar_lead(sesion.lead_id, datos) if datos else {"ok": True}
        resultado = self._h.registrar_lead(
            {
                "id": sesion.lead_id,
                "nombre": str(a.get("nombre") or "Cliente web")[:120],
                "canal": sesion.datos.get("canal", "web"),
                "consentimiento_datos": True,
                **datos,
            }
        )
        sesion.datos["registrado"] = True  # también si quedó en cola: el CRM lo recibirá
        return resultado

    def _cotizar(self, sesion: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        if not sesion.datos.get("registrado"):
            return _SIN_REGISTRO
        requisitos = {k: _a_texto(a[k]) for k in _REQUISITOS if a.get(k) is not None}
        return self._h.cotizar(str(a["servicio_id"]), sesion.lead_id, requisitos)

    def _ver_disponibilidad(self, _: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        dias = min(max(int(a.get("dias") or 7), 1), 14)
        resultado = self._h.ver_disponibilidad(dias)
        if resultado.get("espacios"):
            resultado["espacios"] = resultado["espacios"][:8]
        return resultado

    def _agendar(self, sesion: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        if not sesion.datos.get("registrado"):
            return _SIN_REGISTRO
        modalidad = str(a.get("modalidad") or "videollamada")
        return self._h.agendar(sesion.lead_id, str(a["inicio"]), modalidad)

    def _escalar_a_humano(self, sesion: Sesion, a: dict[str, Any]) -> dict[str, Any]:
        if not sesion.datos.get("registrado"):
            return _SIN_REGISTRO
        return self._h.escalar_a_humano(sesion.lead_id, str(a["motivo"])[:300])
