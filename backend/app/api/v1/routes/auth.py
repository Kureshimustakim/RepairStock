"""HTTP routes for login and the owner account. The rules (wrong-password
lock, password strength) live in app/services/auth.py."""
from datetime import timedelta

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm

from app.api import deps
from app.core import security
from app.core.config import settings
from app.core.security import BoundedRateLimiter
from app.db.session import db_manager
from app.schemas.auth import ChangePasswordRequest, Token, User
from app.services import auth as service


router = APIRouter()

# Any login attempt, per address (in memory).
_login_limiter = BoundedRateLimiter(max_ips=10000, window=15 * 60, limit=20)


def client_ip(request: Request) -> str:
    """The phone's address. On Render the server sits behind a proxy, so
    the real address is the first one in X-Forwarded-For."""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host if request.client else "unknown"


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
async def change_password(body: ChangePasswordRequest, owner: User = Depends(deps.get_owner)):
    await service.change_password(db_manager.db, owner.id, body.current_password, body.new_password)
    return {"message": "Password changed"}
