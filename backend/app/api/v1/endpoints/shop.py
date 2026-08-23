from fastapi import APIRouter, Depends, HTTPException
from app.api import deps
from app.db.session import db_manager
from app.models.user import User
from app.models.shop import ShopProfile, ShopProfileUpdate
from app.services.audit_log import log_audit_event

router = APIRouter()

_SINGLETON_ID = "singleton"


@router.get("/profile", response_model=ShopProfile)
async def get_shop_profile(
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    doc = await db_manager.db.shop_profile.find_one({"_id": _SINGLETON_ID}, {"_id": 0})
    if doc is None:
        return ShopProfile()
    return ShopProfile(**doc)


@router.put("/profile", response_model=ShopProfile)
async def update_shop_profile(
    profile_input: ShopProfileUpdate,
    current_user: User = Depends(deps.get_admin_user),
):
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    profile = ShopProfile(
        shop_name=profile_input.shop_name,
        phone=profile_input.phone,
        email=profile_input.email,
        address=profile_input.address,
        upi_id=profile_input.upi_id,
        receipt_footer=profile_input.receipt_footer,
        business_hours=profile_input.business_hours,
    )
    await db_manager.db.shop_profile.update_one(
        {"_id": _SINGLETON_ID},
        {"$set": profile.model_dump()},
        upsert=True,
    )
    await log_audit_event("shop_profile_changed", current_user.username)
    return profile
