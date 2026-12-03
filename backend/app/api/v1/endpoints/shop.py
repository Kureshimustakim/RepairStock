from fastapi import APIRouter, Depends, HTTPException

from app.api import deps
from app.db.session import db_manager
from app.models.shop import ShopProfile, ShopProfileUpdate
from app.services.common import now_iso

router = APIRouter(dependencies=[Depends(deps.get_owner)])

_SINGLETON_ID = "singleton"


async def load_profile(db) -> dict:
    doc = await db.shop_profile.find_one({"_id": _SINGLETON_ID}, {"_id": 0})
    return ShopProfile(**(doc or {})).model_dump()


@router.get("/profile", response_model=ShopProfile)
async def get_shop_profile():
    return await load_profile(db_manager.db)


@router.put("/profile", response_model=ShopProfile)
async def update_shop_profile(body: ShopProfileUpdate):
    if body.logo and not body.logo.startswith("data:image/"):
        raise HTTPException(status_code=400, detail="Logo must be an image")
    data = {k: (v.strip() if isinstance(v, str) else v) for k, v in body.model_dump().items()}
    data["updated_at"] = now_iso()
    await db_manager.db.shop_profile.update_one({"_id": _SINGLETON_ID}, {"$set": data}, upsert=True)
    return await load_profile(db_manager.db)
