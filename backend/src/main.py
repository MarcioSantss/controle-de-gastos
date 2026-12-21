from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from src.config import settings
from src.database import engine, Base, db_connection_mode
from src import models  # noqa: F401
from src.routers import users, financial

app = FastAPI(title="Controller for Gasts - FinançasPro")

# CORS aberto para Bearer Token (sem cookies, portanto allow_credentials=False)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Erro interno no servidor: {exc}"},
        headers={"Access-Control-Allow-Origin": "*"},
    )


try:
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN supabase_id VARCHAR"))
        except Exception:
            pass
    db_status = f"Conectado ao banco ({db_connection_mode}) e tabelas prontas!"
except Exception as e:
    db_status = f"Erro ao conectar ou criar tabelas: {e}"

app.include_router(users.router)
app.include_router(financial.router)

frontend_dir = Path(__file__).resolve().parents[2] / "frontend"
if frontend_dir.exists():
    app.mount("/app", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")


@app.get("/")
def root():
    if frontend_dir.exists():
        return RedirectResponse(url="/app/index.html")
    return health()


@app.get("/health")
def health():
    return {
        "status": "Backend online!",
        "database": db_status,
        "mode": db_connection_mode,
        "supabase_auth": bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY),
    }


@app.get("/config")
def public_config():
    return {
        "supabaseEnabled": bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY),
        "supabaseUrl": settings.SUPABASE_URL,
        "supabaseAnonKey": settings.SUPABASE_ANON_KEY,
    }
