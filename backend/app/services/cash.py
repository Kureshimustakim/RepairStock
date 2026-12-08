"""Money service. Every rupee in or out is one row in `payments`, with
Cash or GPay. The Cash or GPay balance is money in minus money out."""
from app.core.constants import MODES
from app.core.errors import BusinessError
from app.utils.dates import now_iso, today
from app.utils.ids import new_id


def check_mode(mode: str):
    if mode not in MODES:
        raise BusinessError("Choose Cash or GPay")


async def record(
    db,
    direction: str,
    mode: str,
    amount: int,
    *,
    purpose: str,
    category: str = None,
    party_type: str = None,
    party_id: str = None,
    party_name: str = None,
    ref_type: str = None,
    ref_id: str = None,
    note: str = None,
    date: str = None,
    reversal_of: str = None,
    payment_id: str = None,
    session=None,
) -> dict:
    if direction not in ("in", "out"):
        raise BusinessError("Direction must be in or out")
    check_mode(mode)
    if amount <= 0:
        raise BusinessError("Amount must be more than zero")
    doc = {
        "id": payment_id or new_id(),
        "direction": direction,
        "mode": mode,
        "amount": amount,
        # repair, sale, retailer_payment, purchase, supplier_payment, expense, opening, reversal
        "purpose": purpose,
        "category": category,
        "party_type": party_type,
        "party_id": party_id,
        "party_name": party_name,
        "ref_type": ref_type,
        "ref_id": ref_id,
        "note": note,
        "reversal_of": reversal_of,
        "reversed": False,
        "date": date or today(),
        "created_at": now_iso(),
    }
    await db.payments.insert_one(dict(doc), session=session)
    return doc


async def balances(db, date_to: str = None) -> dict:
    """{'cash': paise, 'gpay': paise} up to and including date_to."""
    # Only rows written by this app (old-format rows have no direction).
    match = {"direction": {"$in": ["in", "out"]}, "mode": {"$in": list(MODES)}}
    if date_to:
        match["date"] = {"$lte": date_to}
    out = {m: 0 for m in MODES}
    pipeline = [
        {"$match": match},
        {"$group": {"_id": {"mode": "$mode", "direction": "$direction"}, "total": {"$sum": "$amount"}}},
    ]
    async for row in db.payments.aggregate(pipeline):
        sign = 1 if row["_id"]["direction"] == "in" else -1
        out[row["_id"]["mode"]] = out.get(row["_id"]["mode"], 0) + sign * row["total"]
    return out
