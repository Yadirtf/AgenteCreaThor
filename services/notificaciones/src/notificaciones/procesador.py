"""Procesa un evento: deduplica, avisa (con PDF si es cotización), gestiona el seguimiento
y publica notificacion.enviada."""

import logging

from comun.eventos import Evento, Productor, TipoEvento
from notificaciones.formateador import formatear
from notificaciones.pdf import generar_pdf
from notificaciones.puertos import Canal, RegistroIdempotencia
from notificaciones.seguimiento import Seguidor

log = logging.getLogger(__name__)


class Procesador:
    def __init__(
        self,
        canal: Canal,
        registro: RegistroIdempotencia,
        productor: Productor,
        seguidor: Seguidor | None = None,
    ) -> None:
        self._canal = canal
        self._registro = registro
        self._productor = productor
        self._seguidor = seguidor

    def manejar(self, evento: Evento) -> None:
        if self._registro.ya_procesado(evento.evento_id):
            log.info("evento duplicado ignorado", extra={"datos": {"evento_id": evento.evento_id}})
            return
        texto = formatear(evento)
        if texto is None:
            return
        # Si algo falla aquí se lanza: el consumidor reintenta y, tras 3 fallos, va a la DLQ.
        self._canal.enviar(texto)
        if evento.tipo is TipoEvento.COTIZACION_GENERADA:
            nombre = f"cotizacion-{evento.datos.get('cotizacion_id', evento.evento_id)}.pdf"
            self._canal.enviar_documento(
                nombre, generar_pdf(evento), f"Cotización · {evento.lead_id}"
            )
        self._actualizar_seguimiento(evento)
        self._registro.marcar(evento.evento_id)  # solo tras completar con éxito
        log.info(
            "notificación enviada",
            extra={"datos": {"tipo": evento.tipo, "canal": self._canal.nombre}},
        )
        self._publicar_confirmacion(evento)

    def _actualizar_seguimiento(self, evento: Evento) -> None:
        if self._seguidor is None:
            return
        if evento.tipo is TipoEvento.COTIZACION_GENERADA:
            self._seguidor.programar(evento)
        elif evento.tipo is TipoEvento.CITA_AGENDADA or (
            evento.tipo is TipoEvento.LEAD_CALIFICADO and evento.datos.get("motivo")
        ):
            self._seguidor.cancelar(evento.lead_id)  # agendó o ya lo atiende el ingeniero

    def _publicar_confirmacion(self, evento: Evento) -> None:
        try:
            self._productor.publicar(
                Evento(
                    tipo=TipoEvento.NOTIFICACION_ENVIADA,
                    lead_id=evento.lead_id,
                    datos={"evento_origen": evento.evento_id, "canal": self._canal.nombre},
                )
            )
        except Exception:
            log.exception("no se pudo publicar notificacion.enviada")
