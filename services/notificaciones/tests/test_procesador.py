import pytest

from comun.eventos import Evento, ProductorEnMemoria, TipoEvento
from notificaciones.adaptadores.idempotencia import RegistroEnMemoria
from notificaciones.formateador import formatear
from notificaciones.procesador import Procesador


class CanalFalso:
    nombre = "falso"

    def __init__(self, falla: bool = False) -> None:
        self.enviados: list[str] = []
        self.documentos: list[tuple[str, bytes]] = []
        self.falla = falla

    def enviar(self, texto: str) -> None:
        if self.falla:
            raise ConnectionError("telegram caído")
        self.enviados.append(texto)

    def verificar(self) -> str:
        return "ok"

    def enviar_documento(self, nombre: str, contenido: bytes, leyenda: str) -> None:
        if self.falla:
            raise ConnectionError("telegram caído")
        self.documentos.append((nombre, contenido))


COTIZACION = Evento(
    tipo=TipoEvento.COTIZACION_GENERADA,
    lead_id="L-1",
    datos={
        "cotizacion_id": "C-1",
        "servicio_nombre": "HotelOS",
        "precio_min_cop": 4_200_000,
        "precio_max_cop": 5_040_000,
        "semanas": 7,
        "reglas_aplicadas": ["P01: +20 % por pasarela"],
    },
)


def armar(canal: CanalFalso) -> tuple[Procesador, ProductorEnMemoria]:
    productor = ProductorEnMemoria()
    return Procesador(canal, RegistroEnMemoria(), productor), productor


def test_formato_cotizacion() -> None:
    texto = formatear(COTIZACION)
    assert texto is not None
    assert "$4.200.000 – $5.040.000 COP" in texto
    assert "P01" in texto


def test_evento_duplicado_no_se_envia_dos_veces() -> None:
    canal = CanalFalso()
    procesador, productor = armar(canal)
    procesador.manejar(COTIZACION)
    procesador.manejar(COTIZACION)  # reentrega tras un reinicio
    assert len(canal.enviados) == 1
    assert [e.tipo for e in productor.publicados] == [TipoEvento.NOTIFICACION_ENVIADA]


def test_eventos_no_notificables_se_ignoran() -> None:
    canal = CanalFalso()
    procesador, _ = armar(canal)
    procesador.manejar(Evento(tipo=TipoEvento.LEAD_CREADO, lead_id="L-1"))
    assert canal.enviados == []


def test_fallo_de_envio_no_marca_como_procesado() -> None:
    canal = CanalFalso(falla=True)
    procesador, _ = armar(canal)
    with pytest.raises(ConnectionError):
        procesador.manejar(COTIZACION)
    canal.falla = False
    procesador.manejar(COTIZACION)  # el reintento sí envía
    assert len(canal.enviados) == 1


def test_lead_calificado_prioridad_alta() -> None:
    texto = formatear(
        Evento(
            tipo=TipoEvento.LEAD_CALIFICADO,
            lead_id="L-1",
            datos={"prioridad": "alta", "nombre": "Ana", "motivo": "pidió humano"},
        )
    )
    assert texto is not None and texto.startswith("🔥") and "pidió humano" in texto


def test_cotizacion_adjunta_pdf() -> None:
    canal = CanalFalso()
    procesador, _ = armar(canal)
    procesador.manejar(COTIZACION)
    assert len(canal.documentos) == 1
    nombre, pdf = canal.documentos[0]
    assert nombre == "cotizacion-C-1.pdf"
    assert pdf.startswith(b"%PDF")
