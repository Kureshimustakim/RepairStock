"""HTTP routes for repairs. The rules live in app/services/repairs.py."""
from fastapi import APIRouter, Depends, Query

from app.api import deps
from app.db.session import db_manager
from app.schemas.repairs import RepairIn, RepairUpdate, PartIn, DeliverIn
from app.services import repairs as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.post("")
async def create_repair(body: RepairIn):
    return await service.create_repair(db_manager.db, body=body)


@router.get("")
async def list_repairs(
    status: str = "",
    q: str = "",
    retailer_id: str = "",
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
):
    return await service.list_repairs(db_manager.db, status=status, q=q, retailer_id=retailer_id, skip=skip, limit=limit)


@router.get("/{repair_id}")
async def get_repair(repair_id: str):
    return await service.get_repair(db_manager.db, repair_id=repair_id)


@router.get("/{repair_id}/password")
async def show_password(repair_id: str):
    return await service.show_password(db_manager.db, repair_id=repair_id)


@router.patch("/{repair_id}")
async def update_repair(repair_id: str, body: RepairUpdate):
    return await service.update_repair(db_manager.db, repair_id=repair_id, body=body)


@router.post("/{repair_id}/parts")
async def add_part(repair_id: str, body: PartIn):
    return await service.add_part(db_manager.db, repair_id=repair_id, body=body)


@router.delete("/{repair_id}/parts/{part_id}")
async def remove_part(repair_id: str, part_id: str):
    return await service.remove_part(db_manager.db, repair_id=repair_id, part_id=part_id)


@router.post("/{repair_id}/deliver")
async def deliver(repair_id: str, body: DeliverIn):
    return await service.deliver(db_manager.db, repair_id=repair_id, body=body)


@router.post("/{repair_id}/undo-delivery")
async def undo_delivery(repair_id: str):
    return await service.undo_delivery(db_manager.db, repair_id=repair_id)


@router.post("/{repair_id}/return")
async def return_without_repair(repair_id: str):
    return await service.return_without_repair(db_manager.db, repair_id=repair_id)
