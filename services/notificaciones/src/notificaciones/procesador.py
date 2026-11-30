"""Procesa un evento: deduplica, envía el aviso y publica notificacion.enviada."""

import logging

from comun.eventos import Evento, Productor, TipoEvento
from notificaciones.formateador import formatear
from notificaciones.puertos import Canal, RegistroIdempotencia

log = logging.getLogger(__name__)


class Procesador:
    def __init__(self, canal: Canal, registro: RegistroIdempotencia, productor: Productor) -> None:
        self._canal = canal
        self._registro = registro
        self._productor = productor

    def manejar(self, evento: Evento) -> None:
        if self._registro.ya_procesado(evento.evento_id):
            log.info("evento duplicado ignorado", extra={"datos": {"evento_id": evento.evento_id}})
            return
        texto = formatear(evento)
        if texto is None:
            return
        self._canal.enviar(texto)  # si falla, se lanza: el consumidor reintenta y luego va a DLQ
        self._registro.marcar(evento.evento_id)  # solo tras enviar con éxito
        log.info(
            "notificación enviada",
            extra={"datos": {"tipo": evento.tipo, "canal": self._canal.nombre}},
        )
        self._publicar_confirmacion(evento)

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
