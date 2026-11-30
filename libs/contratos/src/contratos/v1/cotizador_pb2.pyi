from google.protobuf.internal import containers as _containers
from google.protobuf import descriptor as _descriptor
from google.protobuf import message as _message
from collections.abc import Iterable as _Iterable, Mapping as _Mapping
from typing import ClassVar as _ClassVar, Optional as _Optional

DESCRIPTOR: _descriptor.FileDescriptor

class CotizarRequest(_message.Message):
    __slots__ = ("servicio_id", "lead_id", "requisitos")
    class RequisitosEntry(_message.Message):
        __slots__ = ("key", "value")
        KEY_FIELD_NUMBER: _ClassVar[int]
        VALUE_FIELD_NUMBER: _ClassVar[int]
        key: str
        value: str
        def __init__(self, key: _Optional[str] = ..., value: _Optional[str] = ...) -> None: ...
    SERVICIO_ID_FIELD_NUMBER: _ClassVar[int]
    LEAD_ID_FIELD_NUMBER: _ClassVar[int]
    REQUISITOS_FIELD_NUMBER: _ClassVar[int]
    servicio_id: str
    lead_id: str
    requisitos: _containers.ScalarMap[str, str]
    def __init__(self, servicio_id: _Optional[str] = ..., lead_id: _Optional[str] = ..., requisitos: _Optional[_Mapping[str, str]] = ...) -> None: ...

class Cotizacion(_message.Message):
    __slots__ = ("id", "precio_min_cop", "precio_max_cop", "reglas_aplicadas", "catalogo_en_cache", "semanas_estimadas", "servicio_nombre")
    ID_FIELD_NUMBER: _ClassVar[int]
    PRECIO_MIN_COP_FIELD_NUMBER: _ClassVar[int]
    PRECIO_MAX_COP_FIELD_NUMBER: _ClassVar[int]
    REGLAS_APLICADAS_FIELD_NUMBER: _ClassVar[int]
    CATALOGO_EN_CACHE_FIELD_NUMBER: _ClassVar[int]
    SEMANAS_ESTIMADAS_FIELD_NUMBER: _ClassVar[int]
    SERVICIO_NOMBRE_FIELD_NUMBER: _ClassVar[int]
    id: str
    precio_min_cop: int
    precio_max_cop: int
    reglas_aplicadas: _containers.RepeatedScalarFieldContainer[str]
    catalogo_en_cache: bool
    semanas_estimadas: int
    servicio_nombre: str
    def __init__(self, id: _Optional[str] = ..., precio_min_cop: _Optional[int] = ..., precio_max_cop: _Optional[int] = ..., reglas_aplicadas: _Optional[_Iterable[str]] = ..., catalogo_en_cache: _Optional[bool] = ..., semanas_estimadas: _Optional[int] = ..., servicio_nombre: _Optional[str] = ...) -> None: ...
