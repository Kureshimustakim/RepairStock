"""Encrypts the customer's phone password. It is shown only on the repair
detail screen, behind a Show tap, and never printed or sent."""
import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


def _fernet() -> Fernet:
    secret = (settings.PHONE_PASSWORD_KEY or settings.SECRET_KEY).encode()
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret).digest()))


def encrypt(text: str) -> str:
    return _fernet().encrypt(text.encode()).decode() if text else None


def decrypt(token: str) -> str:
    if not token:
        return None
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken:
        return None
