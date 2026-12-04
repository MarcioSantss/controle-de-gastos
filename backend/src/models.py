from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship
from src.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)

    # Relacionamento: Um usuário pode ter muitos gastos
    gastos = relationship("Gasto", back_populates="owner", cascade="all, delete-orphan")


class Gasto(Base):
    __tablename__ = "gastos"

    id = Column(Integer, primary_key=True, index=True)
    descricao = Column(String, nullable=False)
    valor = Column(Float, nullable=False)
    categoria = Column(String, nullable=False)
    tipo = Column(String, nullable=False)  # <-- NOVO: 'entrada' ou 'saida'
    data = Column(String, nullable=False)  # <-- AJUSTADO: Texto 'AAAA-MM-DD' para casar com o Front
    
    # Chave estrangeira ligando o gasto ao usuário
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))

    # Relacionamento: O gasto pertence a um usuário específico
    owner = relationship("User", back_populates="gastos")