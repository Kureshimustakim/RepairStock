"""The owner account."""
import logging

from app.core import security
from app.core.config import settings
from app.utils.dates import now_iso
from app.utils.ids import new_id

logger = logging.getLogger(__name__)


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
