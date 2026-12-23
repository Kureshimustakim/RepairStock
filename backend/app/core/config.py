"""All server settings in one place, read from environment variables.

Locally they come from backend/.env (copy .env.example); on Render they are
set in the dashboard. Code never reads os.environ itself: it imports
`settings` from here. See .env.example for what each one does.
"""
import logging
import secrets
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_DIR / ".env", case_sensitive=True, extra="ignore")

    # Fixed values (not from the environment)
    PROJECT_NAME: str = "RepairStock API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # MongoDB
    MONGO_URL: str = "mongodb://localhost:27017"
    DB_NAME: str = "repairstock"

    # Login tokens. Empty = a random one per start (logins do not survive a restart).
    SECRET_KEY: str = ""
    # Key for the customer's phone password. Empty = falls back to SECRET_KEY.
    PHONE_PASSWORD_KEY: str = ""

    # First owner account, created at startup only when this username does not exist yet.
    ALLOW_DEFAULT_ADMIN_BOOTSTRAP: bool = False
    BOOTSTRAP_ADMIN_USERNAME: str = "admin"
    BOOTSTRAP_ADMIN_EMAIL: str = "admin@repairstock.com"
    BOOTSTRAP_ADMIN_PASSWORD: str = ""

    # Public GitHub repository whose releases hold each phone app build
    # ("owner/name"); empty = no "Update available" message.
    APP_RELEASES_REPO: str = "Kureshimustakim/RepairStock"

    # API documentation pages (/docs, /redoc, openapi.json): off unless asked
    # for, so the live server doesn't list every route to strangers.
    SHOW_API_DOCS: bool = False

    # Websites allowed to call the API (comma-separated, or *).
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    @field_validator("MONGO_URL")
    @classmethod
    def _mongo_url(cls, v: str) -> str:
        if not v.startswith(("mongodb://", "mongodb+srv://")):
            raise ValueError("MONGO_URL must start with mongodb:// or mongodb+srv://")
        return v

    @field_validator("APP_RELEASES_REPO")
    @classmethod
    def _repo(cls, v: str) -> str:
        if v and v.count("/") != 1:
            raise ValueError('APP_RELEASES_REPO must look like "owner/name" (or be empty)')
        return v

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()

if not settings.SECRET_KEY:
    settings.SECRET_KEY = secrets.token_urlsafe(64)
    logger.warning(
        "SECRET_KEY is not configured; using an ephemeral runtime secret. "
        "Set SECRET_KEY in environment for persistent auth tokens."
    )
