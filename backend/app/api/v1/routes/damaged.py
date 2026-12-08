"""HTTP routes for damaged. The rules live in app/services/damaged.py."""
from fastapi import APIRouter, Depends, Query

from app.api import deps
from app.db.session import db_manager
from app.schemas.damaged import DamagedIn
from app.services import damaged as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.post("")
async def add_damaged(body: DamagedIn):
    return await service.add_damaged(db_manager.db, body=body)


@router.get("")
async def list_damaged(state: str = "", skip: int = Query(0, ge=0), limit: int = Query(200, ge=1, le=1000)):
    return await service.list_damaged(db_manager.db, state=state, skip=skip, limit=limit)


@router.post("/{damaged_id}/replaced")
async def mark_replaced(damaged_id: str):
    return await service.mark_replaced(db_manager.db, damaged_id=damaged_id)


@router.post("/{damaged_id}/loss")
async def mark_loss(damaged_id: str):
    return await service.mark_loss(db_manager.db, damaged_id=damaged_id)
