from comun.eventos import Evento, ProductorEnMemoria, TipoEvento
from notificaciones.adaptadores.idempotencia import RegistroEnMemoria
from notificaciones.adaptadores.seguimientos import SeguimientosEnMemoria
from notificaciones.pdf import generar_pdf
from notificaciones.procesador import Procesador
from notificaciones.seguimiento import MAX_RECORDATORIOS, Seguidor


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


HORA = 3600.0


class Reloj:
    def __init__(self) -> None:
        self.t = 1_000_000.0

    def __call__(self) -> float:
        return self.t


def armar() -> tuple[Procesador, Seguidor, CanalFalso, Reloj]:
    canal, reloj = CanalFalso(), Reloj()
    seguidor = Seguidor(SeguimientosEnMemoria(), canal, espera_s=48 * HORA, reloj=reloj)
    procesador = Procesador(canal, RegistroEnMemoria(), ProductorEnMemoria(), seguidor)
    return procesador, seguidor, canal, reloj


def test_recuerda_a_las_48h_y_maximo_dos_veces() -> None:
    procesador, seguidor, canal, reloj = armar()
    procesador.manejar(COTIZACION)
    enviados_base = len(canal.enviados)
    reloj.t += 47 * HORA
    assert seguidor.revisar() == 0
    reloj.t += 1 * HORA
    assert seguidor.revisar() == 1
    assert "Seguimiento 1/2" in canal.enviados[-1] and "L-1" in canal.enviados[-1]
    reloj.t += 48 * HORA
    assert seguidor.revisar() == 1
    reloj.t += 480 * HORA
    assert seguidor.revisar() == 0
    assert len(canal.enviados) - enviados_base == MAX_RECORDATORIOS


def test_agendar_cita_cancela_el_seguimiento() -> None:
    procesador, seguidor, _, reloj = armar()
    procesador.manejar(COTIZACION)
    procesador.manejar(
        Evento(tipo=TipoEvento.CITA_AGENDADA, lead_id="L-1", datos={"inicio": "2026-12-01T10:00"})
    )
    reloj.t += 49 * HORA
    assert seguidor.revisar() == 0


def test_fallo_del_canal_reintenta_en_el_siguiente_ciclo() -> None:
    procesador, seguidor, canal, reloj = armar()
    procesador.manejar(COTIZACION)
    reloj.t += 48 * HORA
    canal.falla = True
    assert seguidor.revisar() == 0
    canal.falla = False
    assert seguidor.revisar() == 1


def test_pdf_tolera_caracteres_fuera_de_latin1() -> None:
    evento = Evento(
        tipo=TipoEvento.COTIZACION_GENERADA,
        lead_id="L-2",
        datos={**COTIZACION.datos, "reglas_aplicadas": ["P20: ≥ 50 % → complejidad “alta” 🚀"]},
    )
    assert generar_pdf(evento).startswith(b"%PDF")
