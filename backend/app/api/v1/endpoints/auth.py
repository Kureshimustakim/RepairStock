from datetime import datetime, timedelta, timezone
import logging
import secrets

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr

from app.api import deps
from app.core import security
from app.core.config import settings
from app.core.security import BoundedRateLimiter
from app.db.session import db_manager
from app.models.user import Token, User

router = APIRouter()
logger = logging.getLogger(__name__)

# IP limits on top of the per-account lockout.
_login_limiter = BoundedRateLimiter(max_ips=10000, window=15 * 60, limit=10)
_forgot_password_limiter = BoundedRateLimiter(max_ips=10000, window=60 * 60, limit=5)

BAD_LOGIN = "Incorrect username or password"


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    remember_me: bool = Form(False),
):
    if db_manager.db is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not available")
    if _login_limiter.is_rate_limited(_client_ip(request)):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many login attempts. Please try again later.")

    username = security.sanitize_input(form_data.username, max_length=20)
    user = await db_manager.db.users.find_one({"username": username}, {"_id": 0})
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=BAD_LOGIN)

    is_locked, lockout_msg = security.check_account_locked(user.get("lockout_until"))
    if is_locked:
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail=lockout_msg or "Account is temporarily locked")

    if not security.verify_password(form_data.password, user.get("hashed_password", "")):
        failed = user.get("failed_login_attempts", 0) + 1
        update = {"failed_login_attempts": failed, "lockout_until": None}
        if failed >= 5:
            update["lockout_until"] = security.calculate_lockout_time(failed).isoformat()
            logger.warning("Owner account locked after repeated failed logins")
        await db_manager.db.users.update_one({"id": user["id"]}, {"$set": update})
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=BAD_LOGIN)

    await db_manager.db.users.update_one({"id": user["id"]}, {"$set": {"failed_login_attempts": 0, "lockout_until": None}})
    expires = timedelta(days=30) if remember_me else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = security.create_access_token(data={"sub": user["id"]}, expires_delta=expires)
    return Token(access_token=token, token_type="bearer", user=User(**user))


@router.get("/me", response_model=User)
async def get_me(owner: User = Depends(deps.get_owner)):
    return owner


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@router.post("/change-password")
async def change_password(body: ChangePasswordRequest, owner: User = Depends(deps.get_owner)):
    user = await db_manager.db.users.find_one({"id": owner.id}, {"_id": 0})
    if not security.verify_password(body.current_password, user.get("hashed_password", "")):
        raise HTTPException(status_code=400, detail="Current password is wrong")
    ok, error = security.validate_password_strength(body.new_password)
    if not ok:
        raise HTTPException(status_code=400, detail=error)
    await db_manager.db.users.update_one(
        {"id": owner.id}, {"$set": {"hashed_password": security.get_password_hash(body.new_password)}}
    )
    return {"message": "Password changed"}


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    from app.services.email import send_password_reset_email

    if _forgot_password_limiter.is_rate_limited(_client_ip(request)):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many password reset requests. Please try again later.")

    user = await db_manager.db.users.find_one({"email": body.email.lower().strip(), "role": "admin"}, {"_id": 0})
    if user:
        reset_token = secrets.token_urlsafe(48)
        expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        await db_manager.db.users.update_one(
            {"id": user["id"]}, {"$set": {"reset_password_token": reset_token, "reset_password_expires": expires}}
        )
        if not send_password_reset_email(user["email"], reset_token):
            logger.warning("SMTP not configured; password reset email could not be sent")
    return {"message": "If an account exists, a password reset link has been sent to the provided email address."}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    now = datetime.now(timezone.utc).isoformat()
    user = await db_manager.db.users.find_one(
        {"reset_password_token": body.token, "reset_password_expires": {"$gte": now}, "role": "admin"}, {"_id": 0}
    )
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    ok, error = security.validate_password_strength(body.new_password)
    if not ok:
        raise HTTPException(status_code=400, detail=error)
    await db_manager.db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {"hashed_password": security.get_password_hash(body.new_password), "failed_login_attempts": 0, "lockout_until": None},
            "$unset": {"reset_password_token": "", "reset_password_expires": ""},
        },
    )
    return {"message": "Password has been reset successfully."}
