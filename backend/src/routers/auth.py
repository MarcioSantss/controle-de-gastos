from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from src.database import get_db
from src.models import User
from src.security import verify_password

router = APIRouter(prefix="/auth", tags=["Autenticação"])

# Schema simples para receber os dados do formulário de login
class LoginRequest(BaseModel):
    email: str
    password: str

@router.post("/login")
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    # 1. Busca o usuário pelo e-mail
    usuario = db.query(User).filter(User.email == login_data.email).first()
    if not usuario:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="E-mail ou senha incorretos."
        )
    
    # 2. Verifica se a senha está correta
    senha_valida = verify_password(login_data.password, usuario.hashed_password)
    if not senha_valida:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="E-mail ou senha incorretos."
        )
    
    # 3. Retorna exatamente o que o seu frontend (script.js) espera receber
    return {
        "token": f"token-falso-temporario-{usuario.id}", # Logo logo transformamos em JWT real
        "usuario": usuario.nome,
        "email": usuario.email
    }