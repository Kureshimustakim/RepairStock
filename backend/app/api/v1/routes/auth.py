from datetime import datetime, timedelta, timezone
import logging

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from pymongo import ReturnDocument

from app.api import deps
from app.core import security
from app.core.config import settings
from app.core.security import BoundedRateLimiter
from app.db.session import db_manager
from app.schemas.auth import Token, User

router = APIRouter()
logger = logging.getLogger(__name__)

BAD_LOGIN = "Incorrect username or password"

# Wrong passwords. The lock is per account + device address, so somebody
# else typing wrong passwords cannot lock the owner out of their own phone.
DEVICE_LIMIT = 5          # wrong passwords from one address...
DEVICE_WINDOW = timedelta(minutes=15)
ACCOUNT_LIMIT = 30        # ...or from all addresses together (stops guessing from many addresses)
ACCOUNT_WINDOW = timedelta(hours=1)
LOCK_TIME = timedelta(minutes=15)  # always 15 minutes, never longer

# Any login attempt, per address (in memory).
_login_limiter = BoundedRateLimiter(max_ips=10000, window=15 * 60, limit=20)


def client_ip(request: Request) -> str:
    """The phone's address. On Render the server sits behind a proxy, so
    the real address is the first one in X-Forwarded-For."""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host if request.client else "unknown"


def _now():
    return datetime.now(timezone.utc)


def _as_utc(value):
    return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


async def _minutes_locked(db, keys) -> int:
    now = _now()
    longest = 0
    async for doc in db.login_failures.find({"_id": {"$in": keys}}):
        until = _as_utc(doc.get("lock_until"))
        if until and until > now:
            longest = max(longest, int((until - now).total_seconds() // 60) + 1)
    return longest


async def _add_failure(db, key: str, limit: int, window: timedelta):
    now = _now()
    await db.login_failures.delete_one({"_id": key, "expires_at": {"$lte": now}})  # old count ended
    doc = await db.login_failures.find_one_and_update(
        {"_id": key}, {"$inc": {"count": 1}, "$setOnInsert": {"expires_at": now + window}},
        upsert=True, return_document=ReturnDocument.AFTER,
    )
    if doc["count"] >= limit and not doc.get("lock_until"):
        await db.login_failures.update_one(
            {"_id": key}, {"$set": {"lock_until": now + LOCK_TIME, "expires_at": now + LOCK_TIME}},
        )
        logger.warning("Login locked for 15 minutes (%s)", key.split(":")[0])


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

    username = security.sanitize_input(form_data.username, max_length=20)
    name_key = username.lower()
    device_key, account_key = f"device:{name_key}:{ip}", f"account:{name_key}"
    minutes = await _minutes_locked(db, [device_key, account_key])
    if minutes:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many wrong passwords. Try again in {minutes} minute{'s' if minutes != 1 else ''}.",
        )

    user = await db.users.find_one({"username": username}, {"_id": 0})
    ok = bool(user and user.get("role") == "admin" and security.verify_password(form_data.password, user.get("hashed_password", "")))
    if not ok:
        await _add_failure(db, device_key, DEVICE_LIMIT, DEVICE_WINDOW)
        await _add_failure(db, account_key, ACCOUNT_LIMIT, ACCOUNT_WINDOW)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=BAD_LOGIN)

    await db.login_failures.delete_one({"_id": device_key})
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
