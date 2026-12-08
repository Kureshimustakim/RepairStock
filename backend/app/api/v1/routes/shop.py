"""HTTP routes for the shop profile. The rules live in app/services/shop.py."""
from fastapi import APIRouter, Depends

from app.api import deps
from app.db.session import db_manager
from app.schemas.shop import ShopProfile, ShopProfileUpdate
from app.services import shop as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.get("/profile", response_model=ShopProfile)
async def get_shop_profile():
    return await service.load_profile(db_manager.db)


@router.put("/profile", response_model=ShopProfile)
async def update_shop_profile(body: ShopProfileUpdate):
    return await service.save_profile(db_manager.db, body)
