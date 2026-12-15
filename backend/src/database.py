import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from src.config import settings

logger = logging.getLogger(__name__)

SQLITE_FALLBACK_URL = "sqlite:///./financas.db"


def _build_engine(url: str):
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+psycopg2://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg2://", 1)

    if "pgbouncer=true" in url:
        url = url.replace("?pgbouncer=true", "").replace("&pgbouncer=true", "")

    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False}), url

    return create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 5}), url


engine, active_database_url = _build_engine(settings.DATABASE_URL)
db_connection_mode = "sqlite" if active_database_url.startswith("sqlite") else "postgresql"

if not active_database_url.startswith("sqlite"):
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:
        logger.warning(
            "Falha ao conectar ao PostgreSQL (%s). Usando SQLite local como fallback.",
            exc,
        )
        engine, active_database_url = _build_engine(SQLITE_FALLBACK_URL)
        db_connection_mode = "sqlite (fallback)"

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
