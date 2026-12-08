"""The owner account: first-deploy setup, login with the wrong-password lock,
and password change."""
import logging
from datetime import datetime, timedelta, timezone

from pymongo import ReturnDocument

from app.core import security
from app.core.config import settings
from app.core.errors import BusinessError
from app.utils.dates import now_iso
from app.utils.ids import new_id


logger = logging.getLogger(__name__)

BAD_LOGIN = "Incorrect username or password"

# Wrong passwords. The lock is per account + device address, so somebody
# else typing wrong passwords cannot lock the owner out of their own phone.
DEVICE_LIMIT = 5          # wrong passwords from one address...
DEVICE_WINDOW = timedelta(minutes=15)
ACCOUNT_LIMIT = 30        # ...or from all addresses together (stops guessing from many addresses)
ACCOUNT_WINDOW = timedelta(hours=1)
LOCK_TIME = timedelta(minutes=15)  # always 15 minutes, never longer


async def bootstrap_owner(db):
    """Create the owner from env settings when that username does not exist
    yet (first deploy). Off unless ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true."""
    if not settings.ALLOW_DEFAULT_ADMIN_BOOTSTRAP:
        return
    try:
        if await db.users.find_one({"username": settings.BOOTSTRAP_ADMIN_USERNAME}, {"_id": 1}):
            return
        if not settings.BOOTSTRAP_ADMIN_PASSWORD:
            logger.warning("Owner bootstrap is on but BOOTSTRAP_ADMIN_PASSWORD is empty; skipped.")
            return
        await db.users.insert_one({
            "id": new_id(),
            "username": settings.BOOTSTRAP_ADMIN_USERNAME,
            "email": settings.BOOTSTRAP_ADMIN_EMAIL,
            "full_name": "Shop Owner",
            "role": "admin",
            "hashed_password": security.get_password_hash(settings.BOOTSTRAP_ADMIN_PASSWORD),
            "created_at": now_iso(),
        })
        logger.warning("Created the owner account from environment settings.")
    except Exception as e:
        logger.error(f"Failed to check/create the owner account: {e}")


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


async def check_login(db, username: str, password: str, ip: str) -> dict:
    """The owner's user record when the password is right. Counts wrong
    passwords per device and per account, and refuses while locked."""
    username = security.sanitize_input(username, max_length=20)
    name_key = username.lower()
    device_key, account_key = f"device:{name_key}:{ip}", f"account:{name_key}"
    minutes = await _minutes_locked(db, [device_key, account_key])
    if minutes:
        raise BusinessError(f"Too many wrong passwords. Try again in {minutes} minute{'s' if minutes != 1 else ''}.", 429)

    user = await db.users.find_one({"username": username}, {"_id": 0})
    ok = bool(user and user.get("role") == "admin" and security.verify_password(password, user.get("hashed_password", "")))
    if not ok:
        await _add_failure(db, device_key, DEVICE_LIMIT, DEVICE_WINDOW)
        await _add_failure(db, account_key, ACCOUNT_LIMIT, ACCOUNT_WINDOW)
        raise BusinessError(BAD_LOGIN, 401)

    await db.login_failures.delete_one({"_id": device_key})
    return user


async def change_password(db, user_id: str, current: str, new: str) -> None:
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not security.verify_password(current, user.get("hashed_password", "")):
        raise BusinessError("Current password is wrong")
    ok, error = security.validate_password_strength(new)
    if not ok:
        raise BusinessError(error)
    await db.users.update_one({"id": user_id}, {"$set": {"hashed_password": security.get_password_hash(new)}})
