"""Interpretación de lo que escribe el cliente (reglas simples, sin LLM)."""

import unicodedata

PALABRAS_HUMANO = ("humano", "persona", "asesor", "yadir", "ingeniero", "hablar con alguien")
STOPWORDS = {
    "tengo", "quiero", "necesito", "para", "una", "unos", "unas", "como", "que", "mis",
    "con", "los", "las", "del", "por", "mas", "muy", "pero", "esta", "este", "negocio",
}  # fmt: skip


def normalizar(texto: str) -> str:
    sin_tildes = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return " ".join(sin_tildes.lower().split())


def pide_humano(texto: str) -> bool:
    t = normalizar(texto)
    return any(p in t for p in PALABRAS_HUMANO)


def es_si(texto: str) -> bool:
    return normalizar(texto).startswith(("si", "claro", "acepto", "autorizo", "ok", "dale"))


def palabras_clave(texto: str) -> list[str]:
    """Palabras útiles para buscar en el catálogo, de la más larga a la más corta."""
    palabras = {p.strip(".,;:!?¿¡") for p in normalizar(texto).split()}
    utiles = [p for p in palabras if len(p) > 3 and p not in STOPWORDS]
    return sorted(utiles, key=len, reverse=True)


def formatear_cop(valor: int) -> str:
    return f"${valor:,}".replace(",", ".")
