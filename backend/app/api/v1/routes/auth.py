"""HTTP routes for login and the owner account. The rules (wrong-password
lock, password strength) live in app/services/auth.py."""
import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
import jwt

from app.api import deps
from app.core import security
from app.core.config import settings
from app.core.security import BoundedRateLimiter
from app.db.session import db_manager
from app.schemas.auth import ChangePasswordRequest, Token, User
from app.services import auth as service

logger = logging.getLogger(__name__)


router = APIRouter()

# Any login attempt, per address (in memory).
_login_limiter = BoundedRateLimiter(max_ips=10000, window=15 * 60, limit=20)


_warned_no_ip_header = False


def client_ip(request: Request) -> str:
    """The device's address, used for the wrong-password lock.

    On Render, Cloudflare sits in front and sets CF-Connecting-IP and
    True-Client-IP itself, so a sender cannot fake them. X-Forwarded-For is
    NOT used: Render keeps whatever the sender put there, so its first entry
    can be faked to dodge the lock."""
    global _warned_no_ip_header
    for header in ("cf-connecting-ip", "true-client-ip"):
        value = request.headers.get(header, "").strip()
        if value:
            return value[:64]
    host = request.client.host if request.client else "unknown"
    if not _warned_no_ip_header and host not in ("127.0.0.1", "::1", "testclient", "unknown"):
        _warned_no_ip_header = True
        logger.warning("No Cloudflare address header on login; the lock uses the proxy address %s", host)
    return host


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    remember_me: bool = Form(False),
):
    db = db_manager.db
    if db is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not available")
    ip = client_ip(request)
    if _login_limiter.is_rate_limited(ip):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many login attempts. Please try again later.")
    user = await service.check_login(db, form_data.username, form_data.password, ip)
    expires = timedelta(days=30) if remember_me else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = security.create_access_token(data={"sub": user["id"]}, expires_delta=expires)
    return Token(access_token=token, token_type="bearer", user=User(**user))


@router.get("/me", response_model=User)
async def get_me(owner: User = Depends(deps.get_owner)):
    return owner


@router.post("/change-password")
async def change_password(body: ChangePasswordRequest, owner: User = Depends(deps.get_owner),
                          token: str = Depends(deps.oauth2_scheme)):
    """Other devices are logged out; this one gets a fresh token of the same
    kind as its old one ("Keep me signed in" = 30 days, otherwise the normal
    length), matching what the app stores on its side."""
    await service.change_password(db_manager.db, owner.id, body.current_password, body.new_password)
    left = jwt.decode(token, options={"verify_signature": False}).get("exp", 0) - datetime.now(timezone.utc).timestamp()
    normal = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expires = timedelta(days=30) if left > normal.total_seconds() else normal
    return {"message": "Password changed", "access_token": security.create_access_token({"sub": owner.id}, expires_delta=expires)}
