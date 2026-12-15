from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./financas.db"
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SECRET_KEY: str = "d2153c82782c4c5a343cace16e621f49610abb3597318b7909f1b3f456c0542e"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


settings = Settings()
