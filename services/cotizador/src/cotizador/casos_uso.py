"""Caso de uso Cotizar: catálogo → motor de reglas → persistencia → evento."""

import logging
import uuid
from collections.abc import Mapping

from comun.eventos import Evento, Productor, TipoEvento
from cotizador.calculadora import Calculadora
from cotizador.dominio import Cotizacion
from cotizador.puertos import FuenteCatalogo, RepositorioCotizaciones

log = logging.getLogger(__name__)


class Cotizador:
    def __init__(
        self,
        catalogo: FuenteCatalogo,
        calculadora: Calculadora,
        repositorio: RepositorioCotizaciones,
        productor: Productor,
    ) -> None:
        self._catalogo = catalogo
        self._calculadora = calculadora
        self._repo = repositorio
        self._productor = productor

    def cotizar(self, servicio_id: str, lead_id: str, requisitos: Mapping[str, str]) -> Cotizacion:
        servicio, en_cache = self._catalogo.obtener(servicio_id)
        estimacion = self._calculadora.estimar(servicio, requisitos)
        cotizacion = Cotizacion(
            id=f"C-{uuid.uuid4().hex[:8]}",
            lead_id=lead_id,
            servicio_id=servicio.id,
            servicio_nombre=servicio.nombre,
            precio_min_cop=estimacion.precio_min_cop,
            precio_max_cop=estimacion.precio_max_cop,
            semanas_estimadas=estimacion.semanas,
            reglas_aplicadas=estimacion.reglas_aplicadas,
            advertencias=estimacion.advertencias,
            requiere_revision_humana=estimacion.requiere_revision_humana,
            catalogo_en_cache=en_cache,
        )
        self._repo.guardar(cotizacion)
        self._publicar(cotizacion)
        log.info(
            "cotización generada",
            extra={"datos": {"id": cotizacion.id, "en_cache": en_cache}},
        )
        return cotizacion

    def _publicar(self, c: Cotizacion) -> None:
        try:
            self._productor.publicar(
                Evento(
                    tipo=TipoEvento.COTIZACION_GENERADA,
                    lead_id=c.lead_id,
                    datos={
                        "cotizacion_id": c.id,
                        "servicio": c.servicio_id,
                        "servicio_nombre": c.servicio_nombre,
                        "precio_min_cop": c.precio_min_cop,
                        "precio_max_cop": c.precio_max_cop,
                        "semanas": c.semanas_estimadas,
                        "reglas_aplicadas": list(c.reglas_aplicadas),
                        "requiere_revision_humana": c.requiere_revision_humana,
                    },
                )
            )
        except Exception:
            # Publicar es secundario: el cliente recibe su cotización aunque Kafka falle.
            log.exception("no se pudo publicar cotizacion.generada")
