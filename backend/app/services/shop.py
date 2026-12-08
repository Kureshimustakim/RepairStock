"""The shop profile (name, address, logo...) shown on slips and bills."""
from app.core.errors import BusinessError
from app.schemas.shop import ShopProfile, ShopProfileUpdate
from app.utils.dates import now_iso


_SINGLETON_ID = "singleton"


async def load_profile(db) -> dict:
    doc = await db.shop_profile.find_one({"_id": _SINGLETON_ID}, {"_id": 0})
    return ShopProfile(**(doc or {})).model_dump()


async def save_profile(db, body: ShopProfileUpdate) -> dict:
    if body.logo and not body.logo.startswith("data:image/"):
        raise BusinessError("Logo must be an image")
    data = {k: (v.strip() if isinstance(v, str) else v) for k, v in body.model_dump().items()}
    data["updated_at"] = now_iso()
    await db.shop_profile.update_one({"_id": _SINGLETON_ID}, {"$set": data}, upsert=True)
    return await load_profile(db)
