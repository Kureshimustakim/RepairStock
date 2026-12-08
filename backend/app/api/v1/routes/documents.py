"""Slips, receipts and bills as PDF."""
from fastapi import APIRouter, Depends
from fastapi.responses import Response

from app.api import deps
from app.db.session import db_manager
from app.services import pdf
from app.services.repairs import load as load_repair
from app.services.shop import load_profile
from app.core.errors import BusinessError


router = APIRouter(dependencies=[Depends(deps.get_owner)])


def _pdf(data: bytes, name: str) -> Response:
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{name}"'})


@router.get("/repair/{repair_id}/slip")
async def repair_slip(repair_id: str):
    db = db_manager.db
    repair = await load_repair(db, repair_id)
    return _pdf(pdf.repair_slip(repair, await load_profile(db)), f"slip-{repair['token']}.pdf")


@router.get("/repair/{repair_id}/receipt")
async def repair_receipt(repair_id: str):
    db = db_manager.db
    repair = await load_repair(db, repair_id)
    if repair["status"] not in ("delivered", "returned"):
        raise BusinessError("The receipt is ready after delivery")
    return _pdf(pdf.repair_receipt(repair, await load_profile(db)), f"receipt-{repair['token']}.pdf")


@router.get("/sale/{sale_id}")
async def sale_bill(sale_id: str):
    db = db_manager.db
    sale = await db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise BusinessError("Bill not found", 404)
    last = await db.ledger_lines.find_one({"ref_type": "sale", "ref_id": sale_id, "reversal": False}, {"_id": 0}, sort=[("created_at", -1)])
    return _pdf(pdf.sale_bill(sale, await load_profile(db), last["balance_after"] if last else None), f"bill-{sale['bill_no']}.pdf")
