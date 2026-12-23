"""Slips, receipts and bills as PDF."""
from fastapi import APIRouter, Depends
from fastapi.responses import Response

from app.api import deps
from app.db.session import db_manager
from app.services import documents as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


def _pdf(result: tuple[bytes, str]) -> Response:
    data, name = result
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{name}"'})


@router.get("/repair/{repair_id}/slip")
async def repair_slip(repair_id: str):
    return _pdf(await service.repair_slip(db_manager.db, repair_id))


@router.get("/repair/{repair_id}/receipt")
async def repair_receipt(repair_id: str):
    return _pdf(await service.repair_receipt(db_manager.db, repair_id))


@router.get("/sale/{sale_id}")
async def sale_bill(sale_id: str):
    return _pdf(await service.sale_bill(db_manager.db, sale_id))
