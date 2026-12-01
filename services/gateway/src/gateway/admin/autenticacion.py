"""Sesión del panel admin: usuario y clave de .env, cookie firmada con HMAC.

- La clave se compara en tiempo constante; los intentos se limitan por IP.
- La cookie es HttpOnly (JS no la lee) y SameSite=Strict (otro sitio no la envía).
- Las acciones exigen además la cabecera ``X-CreaThor-Admin`` (defensa CSRF extra: una
  cabecera propia obliga al navegador a una verificación CORS previa).
- La firma usa un secreto aleatorio por proceso: reiniciar el gateway cierra las sesiones.
"""

import base64
import hashlib
import hmac
import secrets
import time

from fastapi import HTTPException, Request, status

from gateway.limitador import Limitador

COOKIE = "creathor_admin"
CABECERA_CSRF = "x-creathor-admin"


class Autenticador:
    def __init__(
        self, usuario: str, clave: str, horas: float = 8, limitador: Limitador | None = None
    ) -> None:
        self._usuario = usuario
        self._clave = clave
        self.duracion_s = int(horas * 3600)
        self._secreto = secrets.token_bytes(32)
        self._intentos = limitador or Limitador(maximo=5, ventana_s=60)

    @property
    def habilitado(self) -> bool:
        return bool(self._clave)

    def iniciar_sesion(self, usuario: str, clave: str, ip: str) -> str:
        """Devuelve el valor de la cookie o lanza 401/429/503."""
        if not self.habilitado:
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Panel deshabilitado: define ADMIN_CLAVE en .env y reinicia el gateway",
            )
        self._intentos.verificar(f"login:{ip}")
        usuario_ok = hmac.compare_digest(usuario.encode(), self._usuario.encode())
        clave_ok = hmac.compare_digest(clave.encode(), self._clave.encode())
        if not (usuario_ok and clave_ok):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuario o clave incorrectos")
        return self._firmar(usuario, int(time.time()) + self.duracion_s)

    def usuario_de(self, request: Request) -> str:
        """Dependencia de FastAPI: usuario de la sesión válida o 401."""
        valor = request.cookies.get(COOKIE, "")
        usuario = self._verificar(valor) if self.habilitado else None
        if usuario is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Inicia sesión")
        if request.method not in {"GET", "HEAD"} and request.headers.get(CABECERA_CSRF) != "1":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Falta la cabecera del panel")
        return usuario

    def _firmar(self, usuario: str, expira: int) -> str:
        carga = f"{usuario}|{expira}"
        firma = hmac.new(self._secreto, carga.encode(), hashlib.sha256).hexdigest()
        return base64.urlsafe_b64encode(f"{carga}|{firma}".encode()).decode()

    def _verificar(self, valor: str) -> str | None:
        try:
            usuario, expira, firma = base64.urlsafe_b64decode(valor.encode()).decode().split("|")
            vigente = int(expira) > time.time()
        except ValueError:
            return None
        esperada = hmac.new(self._secreto, f"{usuario}|{expira}".encode(), hashlib.sha256)
        return usuario if vigente and hmac.compare_digest(firma, esperada.hexdigest()) else None
