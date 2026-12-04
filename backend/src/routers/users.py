from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from src.database import get_db
from src.models import User
from src.schemas import UserCreate, UserResponse
from src.security import create_access_token, get_password_hash, verify_password

router = APIRouter(prefix="/usuarios", tags=["Usuários"])


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def criar_usuario(user: UserCreate, db: Session = Depends(get_db)):
    email_normalizado = user.email.strip().lower()
    usuario_existente = db.query(User).filter(User.email == email_normalizado).first()
    if usuario_existente:
        raise HTTPException(status_code=400, detail="Este email já está cadastrado.")

    senha_criptografada = get_password_hash(user.password)
    novo_usuario = User(
        nome=user.nome.strip(),
        email=email_normalizado,
        hashed_password=senha_criptografada,
    )
    db.add(novo_usuario)
    db.commit()
    db.refresh(novo_usuario)
    return novo_usuario


@router.post("/login")
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    email_normalizado = login_data.email.strip().lower()
    usuario = db.query(User).filter(User.email == email_normalizado).first()
    if not usuario or not verify_password(login_data.password, usuario.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha incorretos.",
        )

    token = create_access_token(usuario.id)
    return {
        "token": token,
        "usuario": usuario.nome,
        "email": usuario.email,
    }
