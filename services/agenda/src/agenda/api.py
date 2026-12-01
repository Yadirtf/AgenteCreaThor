"""API REST de la agenda."""

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, status

from agenda.casos_uso import Agenda
from agenda.dominio import CitaNoEncontrada, HorarioNoDisponible, HorarioOcupado
from agenda.esquemas import CitaEntrada, CitaSalida, Espacio, etiqueta
from comun.http_util import exigir_token, instalar_correlacion


def crear_app(agenda: Agenda, token: str = "") -> FastAPI:
    app = FastAPI(title="ms-agenda", version="0.1.0")
    instalar_correlacion(app)
    rutas = APIRouter(dependencies=[Depends(exigir_token(token))])

    @app.get("/health")
    def salud() -> dict[str, str]:
        return {"estado": "ok"}

    @rutas.get("/disponibilidad")
    def disponibilidad(dias: int = Query(default=7, ge=1, le=30)) -> list[Espacio]:
        return [Espacio(inicio=i, etiqueta=etiqueta(i)) for i in agenda.disponibilidad(dias)]

    @rutas.post("/citas", status_code=status.HTTP_201_CREATED)
    def agendar(entrada: CitaEntrada) -> CitaSalida:
        try:
            cita = agenda.agendar(entrada.lead_id, entrada.inicio, entrada.modalidad, entrada.notas)
        except HorarioOcupado as error:
            raise HTTPException(status.HTTP_409_CONFLICT, "Ese horario ya fue tomado") from error
        except HorarioNoDisponible as error:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, "Horario fuera de la disponibilidad"
            ) from error
        return CitaSalida.desde(cita)

    @rutas.delete("/citas/{cita_id}")
    def cancelar(cita_id: str) -> CitaSalida:
        try:
            return CitaSalida.desde(agenda.cancelar(cita_id))
        except CitaNoEncontrada as error:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Cita no encontrada") from error

    @rutas.get("/citas")
    def listar(
        lead_id: str = "", limite: int = Query(default=50, ge=1, le=200)
    ) -> list[CitaSalida]:
        """Con ``lead_id``: las citas de ese lead. Sin él: las próximas (panel admin)."""
        citas = agenda.de_lead(lead_id) if lead_id else agenda.proximas(limite)
        return [CitaSalida.desde(c) for c in citas]

    app.include_router(rutas)
    return app
