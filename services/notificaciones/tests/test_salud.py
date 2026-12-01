import threading
from collections.abc import Iterator

import httpx
import pytest

from notificaciones import salud


@pytest.fixture
def url() -> Iterator[str]:
    servidor = salud.crear_servidor(0)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{servidor.server_address[1]}"
    servidor.shutdown()
    salud.habilitar_prueba("", lambda: (False, []))


def test_health_responde(url: str) -> None:
    assert httpx.get(f"{url}/health").json()["estado"] == "ok"


def test_prueba_sin_token_configurado_no_existe(url: str) -> None:
    assert httpx.post(f"{url}/probar-telegram").status_code == 404


def test_prueba_exige_token_y_devuelve_el_diagnostico(url: str) -> None:
    salud.habilitar_prueba("secreto", lambda: (True, ["✓ enviado"]))
    assert httpx.post(f"{url}/probar-telegram", headers={"x-api-key": "otro"}).status_code == 401
    r = httpx.post(f"{url}/probar-telegram", headers={"x-api-key": "secreto"})
    assert r.json() == {"exito": True, "lineas": ["✓ enviado"]}
