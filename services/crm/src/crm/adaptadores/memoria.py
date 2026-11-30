"""Repositorio de leads en memoria (pruebas y modo sin base de datos)."""

import threading

from crm.dominio import Lead


class RepositorioEnMemoria:
    def __init__(self) -> None:
        self._leads: dict[str, Lead] = {}
        self._candado = threading.Lock()

    def obtener(self, lead_id: str) -> Lead | None:
        return self._leads.get(lead_id)

    def guardar(self, lead: Lead) -> None:
        with self._candado:
            self._leads[lead.id] = lead

    def listar(self, limite: int = 100) -> list[Lead]:
        return sorted(self._leads.values(), key=lambda x: x.creado_en, reverse=True)[:limite]
