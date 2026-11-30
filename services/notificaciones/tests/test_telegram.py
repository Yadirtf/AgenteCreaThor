import httpx
import pytest

from notificaciones.adaptadores.canales import CanalTelegram, ErrorTelegram
from notificaciones.config import Config


def canal(respuestas: dict[str, httpx.Response]) -> tuple[CanalTelegram, list[str]]:
    vistos: list[str] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        metodo = peticion.url.path.rsplit("/", 1)[-1]
        vistos.append(metodo)
        return respuestas.get(metodo, httpx.Response(200, json={"ok": True, "result": {}}))

    return CanalTelegram("123:abc", "999", transporte=httpx.MockTransport(responder)), vistos


def test_verificar_ok_muestra_el_bot() -> None:
    c, _ = canal(
        {"getMe": httpx.Response(200, json={"ok": True, "result": {"username": "creathor_bot"}})}
    )
    assert c.verificar() == "ok (bot @creathor_bot)"


def test_chat_id_incorrecto_se_explica() -> None:
    error = httpx.Response(400, json={"ok": False, "description": "Bad Request: chat not found"})
    c, _ = canal({"getChat": error})
    diagnostico = c.verificar()
    assert "chat not found" in diagnostico and "/start" in diagnostico


def test_token_invalido_se_explica() -> None:
    c, _ = canal({"getMe": httpx.Response(401, json={"ok": False, "description": "Unauthorized"})})
    assert "TELEGRAM_TOKEN es inválido" in c.verificar()


def test_envio_fallido_lanza_con_la_causa() -> None:
    c, _ = canal(
        {"sendMessage": httpx.Response(403, json={"ok": False, "description": "Forbidden"})}
    )
    try:
        c.enviar("hola")
    except ErrorTelegram as error:
        assert "bloqueado" in str(error)
    else:
        raise AssertionError("debió fallar")


def test_envia_documento_como_multipart() -> None:
    c, vistos = canal({})
    c.enviar_documento("cotizacion C-1.pdf", b"%PDF-1.4", "Cotización")
    assert vistos == ["sendDocument"]


def test_config_tolera_espacios_y_retorno_de_carro(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NOTIFICACIONES_TELEGRAM_TOKEN", ' "123:abc"\r')
    monkeypatch.setenv("NOTIFICACIONES_TELEGRAM_CHAT_ID", "999\r")
    config = Config()
    assert (config.telegram_token, config.telegram_chat_id) == ("123:abc", "999")
