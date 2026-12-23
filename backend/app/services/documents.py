"""Slips, receipts and bills as PDF files: loads what each one needs and
builds it with services/pdf.py. Returns (pdf bytes, file name)."""
from app.core.errors import BusinessError
from app.services import pdf
from app.services.repairs import load as load_repair
from app.services.shop import load_profile


async def repair_slip(db, repair_id: str) -> tuple[bytes, str]:
    repair = await load_repair(db, repair_id)
    return pdf.repair_slip(repair, await load_profile(db)), f"slip-{repair['token']}.pdf"


async def repair_receipt(db, repair_id: str) -> tuple[bytes, str]:
    repair = await load_repair(db, repair_id)
    if repair["status"] not in ("delivered", "returned"):
        raise BusinessError("The receipt is ready after delivery")
    return pdf.repair_receipt(repair, await load_profile(db)), f"receipt-{repair['token']}.pdf"


async def sale_bill(db, sale_id: str) -> tuple[bytes, str]:
    sale = await db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise BusinessError("Bill not found", 404)
    # The retailer's balance right after this bill (shown on the bill)
    last = await db.ledger_lines.find_one(
        {"ref_type": "sale", "ref_id": sale_id, "reversal": False}, {"_id": 0}, sort=[("created_at", -1)],
    )
    balance = last["balance_after"] if last else None
    return pdf.sale_bill(sale, await load_profile(db), balance), f"bill-{sale['bill_no']}.pdf"
