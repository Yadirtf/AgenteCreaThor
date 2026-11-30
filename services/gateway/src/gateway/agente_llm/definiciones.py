"""Herramientas que el LLM puede pedir (formato «tools» de OpenAI).

El ``lead_id`` nunca lo decide el modelo: lo pone el gateway según la sesión.
"""

from typing import Any


def _funcion(
    nombre: str, descripcion: str, propiedades: dict[str, Any], requeridas: list[str]
) -> dict[str, Any]:
    return {
        "type": "function",
        "function": {
            "name": nombre,
            "description": descripcion,
            "parameters": {"type": "object", "properties": propiedades, "required": requeridas},
        },
    }


_TEXTO = {"type": "string"}

HERRAMIENTAS: list[dict[str, Any]] = [
    _funcion(
        "buscar_servicios",
        "Busca en el catálogo los servicios que encajan con lo que el cliente necesita. "
        "Con necesidad vacía devuelve todo el catálogo.",
        {"necesidad": {"type": "string", "description": "Palabra clave, p. ej. hotel, eventos"}},
        [],
    ),
    _funcion(
        "detalle_servicio",
        "Descripción, precio base y semanas estimadas de un servicio.",
        {"servicio_id": _TEXTO},
        ["servicio_id"],
    ),
    _funcion(
        "registrar_cliente",
        "Guarda o actualiza los datos del cliente. Úsala SOLO cuando el cliente ya aceptó el "
        "tratamiento de sus datos (Ley 1581 de 2012). Llámala de nuevo para completar datos.",
        {
            "nombre": _TEXTO,
            "consentimiento_datos": {"type": "boolean"},
            "telefono": _TEXTO,
            "negocio": _TEXTO,
            "necesidad": _TEXTO,
            "presupuesto_cop": {"type": "integer"},
            "urgencia": {"type": "string", "enum": ["alta", "normal"]},
            "es_decisor": {"type": "boolean"},
        },
        ["nombre", "consentimiento_datos"],
    ),
    _funcion(
        "cotizar",
        "Precio orientativo calculado por el motor de reglas, con la explicación de cada "
        "ajuste. Nunca inventes precios: usa siempre esta herramienta. Requiere cliente "
        "registrado. Pasa solo los requisitos que el cliente haya dicho.",
        {
            "servicio_id": _TEXTO,
            "usuarios": {"type": "integer"},
            "integraciones": {"type": "integer"},
            "sedes": {"type": "integer"},
            "idiomas": {"type": "integer"},
            "pagos": {"type": "boolean", "description": "Recibir pagos en línea"},
            "diseno_personalizado": {"type": "boolean"},
            "mantenimiento": {"type": "boolean"},
            "urgencia": {"type": "string", "enum": ["alta", "normal"]},
        },
        ["servicio_id"],
    ),
    _funcion(
        "ver_disponibilidad",
        "Espacios libres de Yadir para una reunión (hora de Colombia).",
        {"dias": {"type": "integer", "description": "Días hacia adelante, 1 a 14"}},
        [],
    ),
    _funcion(
        "agendar",
        "Agenda la reunión en un espacio libre. inicio: el valor «inicio» ISO 8601 exacto "
        "que devolvió ver_disponibilidad. Requiere cliente registrado.",
        {
            "inicio": _TEXTO,
            "modalidad": {
                "type": "string",
                "enum": ["videollamada", "presencial_villagarzon", "presencial_mocoa"],
            },
        },
        ["inicio"],
    ),
    _funcion(
        "escalar_a_humano",
        "Avisa a Yadir con prioridad alta para que escriba personalmente al cliente: cuando lo "
        "pida, cuando la agenda no esté disponible o cuando el caso requiera criterio humano.",
        {"motivo": _TEXTO},
        ["motivo"],
    ),
]
