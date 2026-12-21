from datetime import datetime, timedelta, timezone
import hashlib
import json
import time
import urllib.error
import urllib.request
import bcrypt
from jose import JWTError, jwt
from src.config import settings

_SUPABASE_TOKEN_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_TTL_SECONDS = 60


def get_password_hash(password: str) -> str:
    pwd_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt()
    hashed_password = bcrypt.hashpw(pwd_bytes, salt)
    return hashed_password.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def create_access_token(user_id: int, expires_delta: timedelta | None = None) -> str:
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        sub = payload.get("sub")
        return int(sub) if sub is not None else None
    except (JWTError, ValueError, TypeError):
        return None


def verify_supabase_token(token: str) -> dict | None:
    """Valida o access_token do Supabase Auth via /auth/v1/user com cache curto."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        return None

    token_key = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = time.monotonic()
    cached = _SUPABASE_TOKEN_CACHE.get(token_key)
    if cached and cached[0] > now:
        return cached[1]

    base_url = settings.SUPABASE_URL.rstrip("/")
    req = urllib.request.Request(
        f"{base_url}/auth/v1/user",
        headers={
            "apikey": settings.SUPABASE_ANON_KEY,
            "Authorization": f"Bearer {token}",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            if resp.status != 200:
                return None
            data = json.loads(resp.read().decode("utf-8"))
            email = (data.get("email") or "").strip().lower()
            metadata = data.get("user_metadata") or {}
            nome = (metadata.get("nome") or metadata.get("full_name") or email.split("@")[0] or "Usuário").strip()
            result = {
                "supabase_id": data["id"],
                "email": email,
                "nome": nome,
            }
            _SUPABASE_TOKEN_CACHE[token_key] = (now + _CACHE_TTL_SECONDS, result)
            return result
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, json.JSONDecodeError, TimeoutError):
        _SUPABASE_TOKEN_CACHE.pop(token_key, None)
        return None
