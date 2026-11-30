from comun.eventos import ProductorEnMemoria, TipoEvento
from cotizador.adaptadores.cache import CacheEnMemoria
from cotizador.adaptadores.catalogo_resiliente import CatalogoResiliente
from cotizador.adaptadores.repositorio import RepositorioEnMemoria
from cotizador.calculadora import Calculadora
from cotizador.casos_uso import Cotizador
from cotizador.dominio import InfoServicio

HOTEL = InfoServicio("hotelos", "HotelOS", "software", 1_000_000, 6)


class Cliente:
    def obtener(self, servicio_id: str) -> InfoServicio:
        return HOTEL


class ProductorRoto:
    def publicar(self, evento: object) -> None:
        raise ConnectionError("kafka caído")


def armar(productor: object) -> tuple[Cotizador, RepositorioEnMemoria]:
    repo = RepositorioEnMemoria()
    cotizador = Cotizador(
        CatalogoResiliente(Cliente(), CacheEnMemoria()),
        Calculadora.desde_archivo(),
        repo,
        productor,  # type: ignore[arg-type]
    )
    return cotizador, repo


def test_cotizar_guarda_y_publica_evento() -> None:
    productor = ProductorEnMemoria()
    cotizador, repo = armar(productor)
    c = cotizador.cotizar("hotelos", "L-1", {"pagos": "si"})
    assert c.id in repo.cotizaciones
    (evento,) = productor.publicados
    assert evento.tipo is TipoEvento.COTIZACION_GENERADA
    assert evento.lead_id == "L-1"
    assert evento.datos["precio_min_cop"] == c.precio_min_cop


def test_kafka_caido_no_impide_cotizar() -> None:
    cotizador, _ = armar(ProductorRoto())
    assert cotizador.cotizar("hotelos", "L-1", {}).precio_min_cop == 1_000_000
