"""API REST del CRM."""

from collections.abc import Callable

from fastapi import APIRouter, Depends, FastAPI, HTTPException, status

from comun.http_util import exigir_token, instalar_correlacion
from crm.casos_uso import Crm
from crm.dominio import LeadNoEncontrado, SinConsentimiento
from crm.esquemas import Escalamiento, LeadCambios, LeadEntrada, LeadSalida


def crear_app(crm: Crm, token: str = "") -> FastAPI:
    app = FastAPI(title="ms-crm", version="0.1.0")
    instalar_correlacion(app)
    rutas = APIRouter(prefix="/leads", dependencies=[Depends(exigir_token(token))])

    @app.get("/health")
    def salud() -> dict[str, str]:
        return {"estado": "ok"}

    @rutas.post("", status_code=status.HTTP_201_CREATED)
    def registrar(entrada: LeadEntrada) -> LeadSalida:
        try:
            return LeadSalida.desde(crm.registrar(entrada.a_dominio()))
        except SinConsentimiento as error:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "Se requiere autorización de tratamiento de datos (Ley 1581 de 2012)",
            ) from error

    @rutas.get("")
    def listar() -> list[LeadSalida]:
        return [LeadSalida.desde(lead) for lead in crm.listar()]

    @rutas.get("/{lead_id}")
    def obtener(lead_id: str) -> LeadSalida:
        return LeadSalida.desde(_o_404(lambda: crm.obtener(lead_id)))

    @rutas.patch("/{lead_id}")
    def actualizar(lead_id: str, cambios: LeadCambios) -> LeadSalida:
        return LeadSalida.desde(_o_404(lambda: crm.actualizar(lead_id, cambios.cambios())))

    @rutas.post("/{lead_id}/escalar")
    def escalar(lead_id: str, cuerpo: Escalamiento) -> LeadSalida:
        return LeadSalida.desde(_o_404(lambda: crm.escalar(lead_id, cuerpo.motivo)))

    app.include_router(rutas)
    return app


def _o_404[T](accion: Callable[[], T]) -> T:
    try:
        return accion()
    except LeadNoEncontrado as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lead no encontrado") from error
