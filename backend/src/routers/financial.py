from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from src.config import settings
from src.database import get_db
from src.models import Gasto, User
from src.schemas import GastoCreate, GastoResponse
from src.security import decode_access_token, verify_supabase_token

router = APIRouter(tags=["Painel Financeiro"])


def obter_usuario_por_token(
    authorization: str = Header(None),
    db: Session = Depends(get_db),
) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token ausente ou inválido.",
        )

    token = authorization.split(" ", 1)[1].strip()

    if settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY:
        supa_user = verify_supabase_token(token)
        if supa_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sessão do Supabase expirada ou inválida. Faça login novamente.",
            )

        usuario = db.query(User).filter(User.supabase_id == supa_user["supabase_id"]).first()
        if not usuario and supa_user["email"]:
            usuario = db.query(User).filter(User.email == supa_user["email"]).first()
            if usuario:
                usuario.supabase_id = supa_user["supabase_id"]
                db.commit()

        if not usuario:
            usuario = User(
                supabase_id=supa_user["supabase_id"],
                nome=supa_user["nome"],
                email=supa_user["email"] or f"{supa_user['supabase_id']}@supabase.local",
                hashed_password=None,
            )
            db.add(usuario)
            db.commit()
            db.refresh(usuario)

        return usuario.id

    user_id = decode_access_token(token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão expirada ou token inválido. Faça login novamente.",
        )

    usuario = db.query(User.id).filter(User.id == user_id).first()
    if not usuario:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário não encontrado.",
        )
    return user_id


@router.get("/categorias/")
def listar_categorias(user_id: int = Depends(obter_usuario_por_token)):
    return [
        {"nome": "Salário", "icone": "💰"},
        {"nome": "Alimentação", "icone": "🍔"},
        {"nome": "Transporte", "icone": "🚗"},
        {"nome": "Lazer", "icone": "🎉"},
        {"nome": "Saúde", "icone": "🏥"},
        {"nome": "Moradia", "icone": "🏠"},
        {"nome": "Educação", "icone": "📚"},
        {"nome": "Outros", "icone": "✨"},
    ]


@router.get("/transacoes/", response_model=list[GastoResponse])
def listar_transacoes(
    db: Session = Depends(get_db),
    user_id: int = Depends(obter_usuario_por_token),
):
    return (
        db.query(Gasto)
        .filter(Gasto.user_id == user_id)
        .order_by(Gasto.data.desc(), Gasto.id.desc())
        .all()
    )


@router.post("/transacoes/", response_model=GastoResponse, status_code=status.HTTP_201_CREATED)
def criar_transacao(
    dados: GastoCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(obter_usuario_por_token),
):
    novo_gasto = Gasto(
        user_id=user_id,
        descricao=dados.descricao.strip(),
        valor=dados.valor,
        tipo=dados.tipo,
        categoria=dados.categoria,
        data=dados.data,
    )
    db.add(novo_gasto)
    db.commit()
    db.refresh(novo_gasto)
    return novo_gasto


@router.put("/transacoes/{id}", response_model=GastoResponse)
def atualizar_transacao(
    id: int,
    dados: GastoCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(obter_usuario_por_token),
):
    gasto = db.query(Gasto).filter(Gasto.id == id, Gasto.user_id == user_id).first()
    if not gasto:
        raise HTTPException(status_code=404, detail="Lançamento não encontrado.")

    gasto.descricao = dados.descricao.strip()
    gasto.valor = dados.valor
    gasto.tipo = dados.tipo
    gasto.categoria = dados.categoria
    gasto.data = dados.data
    db.commit()
    db.refresh(gasto)
    return gasto


@router.delete("/transacoes/{id}")
def deletar_transacao(
    id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(obter_usuario_por_token),
):
    gasto = db.query(Gasto).filter(Gasto.id == id, Gasto.user_id == user_id).first()
    if not gasto:
        raise HTTPException(status_code=404, detail="Lançamento não encontrado.")

    db.delete(gasto)
    db.commit()
    return {"message": "Deletado com sucesso"}
