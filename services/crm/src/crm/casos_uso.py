"""Casos de uso del CRM: registrar, actualizar, escalar y reaccionar a eventos."""

import logging
from typing import Any

from comun.eventos import Evento, Productor, TipoEvento
from crm.calificacion import Calificador
from crm.dominio import Etapa, Lead, LeadNoEncontrado, SinConsentimiento
from crm.puertos import RepositorioLeads

log = logging.getLogger(__name__)

CAMPOS_EDITABLES = {
    "nombre",
    "telefono",
    "negocio",
    "necesidad",
    "presupuesto_cop",
    "urgencia",
    "es_decisor",
    "canal",
}


class Crm:
    def __init__(
        self, repo: RepositorioLeads, calificador: Calificador, productor: Productor
    ) -> None:
        self._repo = repo
        self._calificador = calificador
        self._productor = productor

    def registrar(self, lead: Lead) -> Lead:
        """Idempotente por ``lead.id``: repetir el registro actualiza en vez de duplicar."""
        if not lead.consentimiento_datos:
            raise SinConsentimiento(lead.id)
        existente = self._repo.obtener(lead.id)
        if existente is not None:
            cambios = {c: getattr(lead, c) for c in CAMPOS_EDITABLES if getattr(lead, c)}
            return self._guardar(existente, existente.con(**cambios))
        nuevo = self._calificador.calificar(lead)
        self._repo.guardar(nuevo)
        self._publicar(
            TipoEvento.LEAD_CREADO, nuevo, {"nombre": nuevo.nombre, "canal": nuevo.canal}
        )
        self._avisar_si_se_califico(None, nuevo)
        return nuevo

    def obtener(self, lead_id: str) -> Lead:
        lead = self._repo.obtener(lead_id)
        if lead is None:
            raise LeadNoEncontrado(lead_id)
        return lead

    def listar(self) -> list[Lead]:
        return self._repo.listar()

    def actualizar(self, lead_id: str, cambios: dict[str, Any]) -> Lead:
        lead = self.obtener(lead_id)
        permitidos = {k: v for k, v in cambios.items() if k in CAMPOS_EDITABLES}
        return self._guardar(lead, lead.con(**permitidos))

    def escalar(self, lead_id: str, motivo: str) -> Lead:
        lead = self.obtener(lead_id)
        actualizado = self._guardar(lead, lead.con(pidio_humano=True, etapa=Etapa.ESCALADO))
        self._publicar(
            TipoEvento.LEAD_CALIFICADO,
            actualizado,
            {"motivo": motivo, "prioridad": "alta", **_resumen(actualizado)},
        )
        return actualizado

    def aplicar_evento(self, evento: Evento) -> None:
        """Reacciona a eventos de otros servicios (consistencia eventual)."""
        lead = self._repo.obtener(evento.lead_id)
        if lead is None:
            log.info("evento de lead desconocido ignorado", extra={"datos": {"tipo": evento.tipo}})
            return
        if evento.tipo is TipoEvento.COTIZACION_GENERADA:
            etapa = lead.etapa if lead.etapa is not Etapa.NUEVO else Etapa.COTIZADO
            self._guardar(lead, lead.con(ultima_cotizacion=evento.datos, etapa=etapa))
        elif evento.tipo is TipoEvento.CITA_AGENDADA:
            self._guardar(lead, lead.con(etapa=Etapa.CITA_AGENDADA))
        elif evento.tipo is TipoEvento.CITA_CANCELADA:
            self._guardar(lead, lead.con(etapa=Etapa.CITA_PENDIENTE))

    def _guardar(self, antes: Lead, despues: Lead) -> Lead:
        calificado = self._calificador.calificar(despues)
        self._repo.guardar(calificado)
        self._avisar_si_se_califico(antes, calificado)
        return calificado

    def _avisar_si_se_califico(self, antes: Lead | None, despues: Lead) -> None:
        """Publica ``lead.calificado`` solo en la transición no calificado → calificado."""
        if despues.calificado and not (antes and antes.calificado):
            self._publicar(
                TipoEvento.LEAD_CALIFICADO,
                despues,
                {"prioridad": despues.prioridad, **_resumen(despues)},
            )

    def _publicar(self, tipo: TipoEvento, lead: Lead, datos: dict[str, Any]) -> None:
        try:
            self._productor.publicar(Evento(tipo=tipo, lead_id=lead.id, datos=datos))
        except Exception:
            log.exception("no se pudo publicar evento", extra={"datos": {"tipo": tipo}})


def _resumen(lead: Lead) -> dict[str, Any]:
    return {
        "nombre": lead.nombre,
        "telefono": lead.telefono,
        "negocio": lead.negocio,
        "necesidad": lead.necesidad,
        "puntaje": lead.puntaje,
        "explicacion": list(lead.explicacion),
    }
