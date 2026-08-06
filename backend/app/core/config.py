import os
import secrets
import logging
from pathlib import Path
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Load .env file
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")
logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    PROJECT_NAME: str = "RealRepair API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # MongoDB
    MONGO_URL: str = os.getenv("MONGO_URL", "mongodb://localhost:27017")
    DB_NAME: str = os.getenv("DB_NAME", "repair_stock")

    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ALLOW_DEFAULT_ADMIN_BOOTSTRAP: bool = os.getenv(
        "ALLOW_DEFAULT_ADMIN_BOOTSTRAP", "false"
    ).lower() == "true"
    BOOTSTRAP_ADMIN_USERNAME: str = os.getenv("BOOTSTRAP_ADMIN_USERNAME", "admin")
    BOOTSTRAP_ADMIN_EMAIL: str = os.getenv(
        "BOOTSTRAP_ADMIN_EMAIL", "admin@repairstock.com"
    )
    BOOTSTRAP_ADMIN_PASSWORD: str = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")

    # SMS
    SMS_PROVIDER: str = os.getenv("SMS_PROVIDER", "twilio")
    TWILIO_ACCOUNT_SID: str = os.getenv("TWILIO_ACCOUNT_SID", "")
    TWILIO_AUTH_TOKEN: str = os.getenv("TWILIO_AUTH_TOKEN", "")
    TWILIO_PHONE_NUMBER: str = os.getenv("TWILIO_PHONE_NUMBER", "")

    # Uploads
    UPLOAD_DIR: Path = ROOT_DIR / "uploads"
    MAX_UPLOAD_SIZE_MB: int = 20

    # CORS
    CORS_ORIGINS: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001",
    )

    # Email (SMTP) — optional; password reset emails are sent only if SMTP_HOST is set
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "noreply@repairstock.com")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")

    # MongoDB TLS debug fallback. Do not enable in production unless you
    # are troubleshooting an Atlas connection issue.
    MONGO_TLS_INSECURE: bool = os.getenv("MONGO_TLS_INSECURE", "false").lower() == "true"

    class Config:
        case_sensitive = True


settings = Settings()

if not settings.SECRET_KEY:
    settings.SECRET_KEY = secrets.token_urlsafe(64)
    logger.warning(
        "SECRET_KEY is not configured; using an ephemeral runtime secret. "
        "Set SECRET_KEY in environment for persistent auth tokens."
    )
