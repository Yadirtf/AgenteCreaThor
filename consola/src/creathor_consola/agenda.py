"""Agenda del ingeniero en SQLite: horario laboral, espacios libres y citas."""

import sqlite3
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ZONA = ZoneInfo("America/Bogota")
HORAS_POR_DIA: dict[int, tuple[int, ...]] = {
    **{d: (8, 9, 10, 14, 15, 16) for d in range(5)},  # lunes a viernes
    5: (9, 10),  # sábado
}
ANTICIPACION_MINIMA = timedelta(hours=2)


class Agenda:
    def __init__(self, ruta_db: Path) -> None:
        self._db = sqlite3.connect(ruta_db)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS citas ("
            " id INTEGER PRIMARY KEY AUTOINCREMENT, inicio TEXT UNIQUE NOT NULL,"
            " cliente TEXT NOT NULL, contacto TEXT NOT NULL, motivo TEXT NOT NULL,"
            " creada TEXT NOT NULL)"
        )
        self._db.commit()

    def libres(self, dias: int = 7, maximo: int = 12, ahora: datetime | None = None) -> list[str]:
        ahora = ahora or datetime.now(ZONA)
        tomados = {fila[0] for fila in self._db.execute("SELECT inicio FROM citas")}
        limite = ahora + ANTICIPACION_MINIMA
        salida: list[str] = []
        for i in range(max(1, min(dias, 30))):
            dia: date = (ahora.astimezone(ZONA) + timedelta(days=i)).date()
            for hora in HORAS_POR_DIA.get(dia.weekday(), ()):
                inicio = datetime.combine(dia, time(hora), tzinfo=ZONA)
                if inicio >= limite and inicio.isoformat() not in tomados:
                    salida.append(inicio.isoformat())
                    if len(salida) >= maximo:
                        return salida
        return salida

    def agendar(
        self, inicio_iso: str, cliente: str, contacto: str, motivo: str
    ) -> dict[str, object]:
        inicio = datetime.fromisoformat(inicio_iso)
        if inicio.tzinfo is None:
            inicio = inicio.replace(tzinfo=ZONA)
        inicio = inicio.astimezone(ZONA)
        if inicio.isoformat() not in self.libres(dias=30, maximo=1000):
            return {"ok": False, "error": "Ese horario no está libre. Consulta ver_disponibilidad."}
        cursor = self._db.execute(
            "INSERT INTO citas (inicio, cliente, contacto, motivo, creada) VALUES (?, ?, ?, ?, ?)",
            (inicio.isoformat(), cliente, contacto, motivo, datetime.now(ZONA).isoformat()),
        )
        self._db.commit()
        return {
            "ok": True,
            "cita_id": cursor.lastrowid,
            "inicio": inicio.isoformat(),
            "cliente": cliente,
        }

    def citas(self) -> list[dict[str, object]]:
        filas = self._db.execute(
            "SELECT id, inicio, cliente, contacto, motivo FROM citas ORDER BY inicio"
        )
        return [
            {"id": f[0], "inicio": f[1], "cliente": f[2], "contacto": f[3], "motivo": f[4]}
            for f in filas
        ]
