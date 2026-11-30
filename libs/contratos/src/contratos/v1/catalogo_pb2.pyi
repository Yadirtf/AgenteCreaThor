from google.protobuf.internal import containers as _containers
from google.protobuf import descriptor as _descriptor
from google.protobuf import message as _message
from collections.abc import Iterable as _Iterable
from typing import ClassVar as _ClassVar, Optional as _Optional

DESCRIPTOR: _descriptor.FileDescriptor

class ObtenerServicioRequest(_message.Message):
    __slots__ = ("id",)
    ID_FIELD_NUMBER: _ClassVar[int]
    id: str
    def __init__(self, id: _Optional[str] = ...) -> None: ...

class ListarServiciosRequest(_message.Message):
    __slots__ = ("categoria", "palabra_clave", "presupuesto_max")
    CATEGORIA_FIELD_NUMBER: _ClassVar[int]
    PALABRA_CLAVE_FIELD_NUMBER: _ClassVar[int]
    PRESUPUESTO_MAX_FIELD_NUMBER: _ClassVar[int]
    categoria: str
    palabra_clave: str
    presupuesto_max: int
    def __init__(self, categoria: _Optional[str] = ..., palabra_clave: _Optional[str] = ..., presupuesto_max: _Optional[int] = ...) -> None: ...

class Servicio(_message.Message):
    __slots__ = ("id", "nombre", "descripcion", "precio_base_cop", "semanas_estimadas", "casos_de_uso", "categoria")
    ID_FIELD_NUMBER: _ClassVar[int]
    NOMBRE_FIELD_NUMBER: _ClassVar[int]
    DESCRIPCION_FIELD_NUMBER: _ClassVar[int]
    PRECIO_BASE_COP_FIELD_NUMBER: _ClassVar[int]
    SEMANAS_ESTIMADAS_FIELD_NUMBER: _ClassVar[int]
    CASOS_DE_USO_FIELD_NUMBER: _ClassVar[int]
    CATEGORIA_FIELD_NUMBER: _ClassVar[int]
    id: str
    nombre: str
    descripcion: str
    precio_base_cop: int
    semanas_estimadas: int
    casos_de_uso: _containers.RepeatedScalarFieldContainer[str]
    categoria: str
    def __init__(self, id: _Optional[str] = ..., nombre: _Optional[str] = ..., descripcion: _Optional[str] = ..., precio_base_cop: _Optional[int] = ..., semanas_estimadas: _Optional[int] = ..., casos_de_uso: _Optional[_Iterable[str]] = ..., categoria: _Optional[str] = ...) -> None: ...
