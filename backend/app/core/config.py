import os
import secrets
import logging
from pathlib import Path
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")
logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    PROJECT_NAME: str = "RepairStock API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # MongoDB
    MONGO_URL: str = os.getenv("MONGO_URL", "mongodb://localhost:27017")
    DB_NAME: str = os.getenv("DB_NAME", "repairstock")

    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    # Key for the customer's phone password. Falls back to SECRET_KEY.
    PHONE_PASSWORD_KEY: str = os.getenv("PHONE_PASSWORD_KEY", "")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # First owner account, created at startup only when no user exists yet.
    ALLOW_DEFAULT_ADMIN_BOOTSTRAP: bool = os.getenv(
        "ALLOW_DEFAULT_ADMIN_BOOTSTRAP", "false"
    ).lower() == "true"
    BOOTSTRAP_ADMIN_USERNAME: str = os.getenv("BOOTSTRAP_ADMIN_USERNAME", "admin")
    BOOTSTRAP_ADMIN_EMAIL: str = os.getenv(
        "BOOTSTRAP_ADMIN_EMAIL", "admin@repairstock.com"
    )
    BOOTSTRAP_ADMIN_PASSWORD: str = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")

    # Public GitHub repository whose releases hold each phone app build
    # ("owner/name"); empty = no "Update available" message.
    APP_RELEASES_REPO: str = os.getenv("APP_RELEASES_REPO", "Kureshimustakim/RepairStock")

    # API documentation pages (/docs, /redoc, openapi.json): off unless asked
    # for, so the live server doesn't list every route to strangers.
    SHOW_API_DOCS: bool = os.getenv("SHOW_API_DOCS", "false").lower() == "true"

    # CORS
    CORS_ORIGINS: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )

    class Config:
        case_sensitive = True


settings = Settings()

if not settings.SECRET_KEY:
    settings.SECRET_KEY = secrets.token_urlsafe(64)
    logger.warning(
        "SECRET_KEY is not configured; using an ephemeral runtime secret. "
        "Set SECRET_KEY in environment for persistent auth tokens."
    )
