"""Ledger service: one ledger per retailer and per supplier.

amount > 0 means the balance goes up: the retailer owes the shop more, or
the shop owes the supplier more. Payments are negative lines. Every line
stores the balance after it.
"""
from pymongo import ReturnDocument

from app.core.errors import BusinessError
from app.utils.dates import now_iso, today
from app.utils.ids import new_id


PARTY_COLLECTIONS = {"retailer": "retailers", "supplier": "suppliers"}


def party_collection(db, party_type: str):
    if party_type not in PARTY_COLLECTIONS:
        raise BusinessError("Unknown party type")
    return db[PARTY_COLLECTIONS[party_type]]


async def get_party(db, party_type: str, party_id: str, session=None) -> dict:
    party = await party_collection(db, party_type).find_one({"id": party_id}, {"_id": 0}, session=session)
    if not party:
        raise BusinessError(f"{party_type.title()} not found", 404)
    return party


def require_active(party: dict) -> dict:
    """New bills and repairs only for active parties. Money in or out stays
    allowed, so old dues can still be settled."""
    if party.get("active") is False:
        raise BusinessError(f"{party['name']} is inactive. Make them active first.")
    return party


def new_line(party_type: str, party_id: str, party_name: str, amount: int, balance_after: int, *, kind: str,
             ref_type: str = None, ref_id: str = None, note: str = None, mode: str = None, reversal: bool = False) -> dict:
    """One ledger line, as it is stored."""
    return {
        "id": new_id(),
        "party_type": party_type,
        "party_id": party_id,
        "party_name": party_name,
        "amount": amount,
        "balance_after": balance_after,
        "kind": kind,  # opening, sale, repair, purchase, payment, reversal
        "mode": mode,
        "ref_type": ref_type,
        "ref_id": ref_id,
        "note": note,
        "reversal": reversal,
        "reversed": False,
        "date": today(),
        "created_at": now_iso(),
    }


async def add_line(
    db,
    party_type: str,
    party_id: str,
    amount: int,
    *,
    kind: str,
    ref_type: str = None,
    ref_id: str = None,
    note: str = None,
    mode: str = None,
    reversal: bool = False,
    session=None,
) -> dict:
    party = await party_collection(db, party_type).find_one_and_update(
        {"id": party_id},
        {"$inc": {"balance": amount}},
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
        session=session,
    )
    if not party:
        raise BusinessError(f"{party_type.title()} not found", 404)
    line = new_line(party_type, party_id, party.get("name"), amount, party["balance"], kind=kind,
                    ref_type=ref_type, ref_id=ref_id, note=note, mode=mode, reversal=reversal)
    await db.ledger_lines.insert_one(dict(line), session=session)
    return line
