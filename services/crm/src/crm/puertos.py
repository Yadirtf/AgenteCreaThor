"""Puertos del CRM."""

from typing import Protocol

from crm.dominio import Lead


class RepositorioLeads(Protocol):
    def obtener(self, lead_id: str) -> Lead | None: ...

    def guardar(self, lead: Lead) -> None: ...

    def listar(self, limite: int = 100) -> list[Lead]: ...
