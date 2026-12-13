"""App settings, read from backend/.env (or real environment variables, which win)."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"

    # e.g. mysql+pymysql://user:password@host:port/bloomsurvey
    database_url: str
    # Path to the CA certificate the cloud database gives you (relative to backend/).
    # Leave empty for a local MySQL without SSL.
    db_ssl_ca: str | None = None

    jwt_secret: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7

    # Comma-separated list, or * for any origin.
    cors_origins: str = "*"

    # Password given to every sample account by scripts/seed.py (development only).
    seed_password: str = "Password123"

    @field_validator("db_ssl_ca")
    @classmethod
    def _resolve_ca_path(cls, value: str | None) -> str | None:
        if not value:
            return None
        path = Path(value)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return str(path)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
