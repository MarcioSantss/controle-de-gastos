from typing import Literal
from pydantic import BaseModel, Field


class UserCreate(BaseModel):
    nome: str = Field(min_length=1)
    email: str = Field(min_length=3)
    password: str = Field(min_length=4)


class UserResponse(BaseModel):
    id: int
    nome: str
    email: str

    class Config:
        from_attributes = True


class GastoCreate(BaseModel):
    descricao: str = Field(min_length=1)
    valor: float = Field(gt=0)
    categoria: str = Field(min_length=1)
    tipo: Literal["entrada", "saida"]
    data: str  # 'AAAA-MM-DD'


class GastoResponse(GastoCreate):
    id: int
    user_id: int

    class Config:
        from_attributes = True


class CategoriaCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=40)
    icone: str = Field(default="✨", max_length=8)


class CategoriaResponse(BaseModel):
    id: int | None = None
    nome: str
    icone: str
    padrao: bool = False

    class Config:
        from_attributes = True
