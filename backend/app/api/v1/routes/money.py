"""Money in and out, always Cash or GPay: retailer payments, supplier
payments, expenses, opening balances and the Cash/GPay flow."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api import deps
from app.db.session import db_manager, transaction
from app.services import cash, ledger, reversal
from app.core.constants import EXPENSE_CATEGORIES, MODES
from app.core.errors import BusinessError
from app.utils.dates import today
from app.utils.ids import new_id
from app.utils.money import paise_to_rupees
from app.utils.text import clean

router = APIRouter(dependencies=[Depends(deps.get_owner)])


class PartyPayment(BaseModel):
    party_id: str
    amount: int = Field(gt=0)
    mode: str
    note: str = Field(default="", max_length=200)


class ExpenseIn(BaseModel):
    category: str
    amount: int = Field(gt=0)
    mode: str
    note: str = Field(default="", max_length=200)
    date: Optional[str] = None


class OwnerMoney(BaseModel):
    direction: str  # in = owner adds money, out = owner takes money
    mode: str
    amount: int = Field(gt=0)
    note: str = Field(default="", max_length=200)


class TransferIn(BaseModel):
    from_mode: str  # cash -> gpay or gpay -> cash
    amount: int = Field(gt=0)
    note: str = Field(default="", max_length=200)


class OpeningCash(BaseModel):
    cash: int = Field(default=0, ge=0)
    gpay: int = Field(default=0, ge=0)


async def party_payment(db, party_type: str, body: PartyPayment) -> dict:
    cash.check_mode(body.mode)
    party = await ledger.get_party(db, party_type, body.party_id)
    pay_id = new_id()
    purpose = f"{party_type}_payment"
    async with transaction() as s:
        payment = await cash.record(
            db, "in" if party_type == "retailer" else "out", body.mode, body.amount,
            purpose=purpose, party_type=party_type, party_id=party["id"], party_name=party["name"],
            ref_type="payment", ref_id=pay_id, note=clean(body.note) or None, payment_id=pay_id, session=s,
        )
        line = await ledger.add_line(
            db, party_type, party["id"], -body.amount, kind="payment", ref_type="payment", ref_id=pay_id,
            note=clean(body.note) or None, mode=body.mode, session=s,
        )
    return {"payment": payment, "balance_before": line["balance_after"] + body.amount, "balance_after": line["balance_after"], "party": party}


@router.post("/receive")
async def receive_from_retailer(body: PartyPayment):
    """Retailer pays any amount, part or full. No matching to bills."""
    return await party_payment(db_manager.db, "retailer", body)


@router.post("/pay-supplier")
async def pay_supplier(body: PartyPayment):
    return await party_payment(db_manager.db, "supplier", body)


@router.post("/expense")
async def add_expense(body: ExpenseIn):
    if body.category not in EXPENSE_CATEGORIES:
        raise BusinessError("Choose an expense category")
    pay_id = new_id()
    async with transaction() as s:
        return await cash.record(
            db_manager.db, "out", body.mode, body.amount, purpose="expense", category=body.category,
            ref_type="payment", ref_id=pay_id, note=clean(body.note) or None, date=body.date or today(),
            payment_id=pay_id, session=s,
        )


@router.post("/owner")
async def owner_money(body: OwnerMoney):
    """Owner's own money put into the shop (in) or taken out (out). Not
    income or expense; it only moves the Cash or GPay balance."""
    if body.direction not in ("in", "out"):
        raise BusinessError("Choose Add money or Take money")
    cash.check_mode(body.mode)
    pay_id = new_id()
    async with transaction() as s:
        return await cash.record(
            db_manager.db, body.direction, body.mode, body.amount,
            purpose="owner_in" if body.direction == "in" else "owner_out",
            ref_type="payment", ref_id=pay_id, note=clean(body.note) or None, payment_id=pay_id, session=s,
        )


@router.post("/transfer")
async def transfer(body: TransferIn):
    """Cash deposited into the bank (cash -> gpay) or withdrawn (gpay -> cash).
    Two entries with the same reference, so Cancel undoes both."""
    cash.check_mode(body.from_mode)
    to_mode = "gpay" if body.from_mode == "cash" else "cash"
    pay_id = new_id()
    note = clean(body.note) or None
    async with transaction() as s:
        out = await cash.record(db_manager.db, "out", body.from_mode, body.amount, purpose="transfer",
                                ref_type="payment", ref_id=pay_id, note=note, payment_id=pay_id, session=s)
        await cash.record(db_manager.db, "in", to_mode, body.amount, purpose="transfer",
                          ref_type="payment", ref_id=pay_id, note=note, session=s)
    return out


@router.get("/balances")
async def current_balances():
    """Current Cash and GPay balance, used to warn before going minus."""
    return await cash.balances(db_manager.db)


@router.post("/{payment_id}/cancel")
async def cancel_payment(payment_id: str):
    """Cancels a retailer payment, supplier payment or expense with
    reversing entries. Sale, purchase and repair money is cancelled from
    the bill or repair itself."""
    db = db_manager.db
    payment = await db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not payment:
        raise BusinessError("Payment not found", 404)
    if payment["ref_type"] != "payment":
        raise BusinessError("Cancel this from its bill or repair")
    if payment["reversed"]:
        raise BusinessError("Already cancelled")
    async with transaction() as s:
        # First write: only one save can cancel this payment (and a transfer's other half).
        claimed = await db.payments.update_many(
            {"ref_type": "payment", "ref_id": payment["ref_id"], "reversal_of": None, "reversed": False, "cancelling": {"$ne": True}},
            {"$set": {"cancelling": True}}, session=s,
        )
        if not claimed.modified_count:
            raise BusinessError("Already cancelled. Refresh to see it.", 409)
        unclaim = ({"ref_type": "payment", "ref_id": payment["ref_id"]}, {"$unset": {"cancelling": ""}})
        try:
            await reversal.reverse_ref(db, "payment", payment["ref_id"], note="Payment cancelled", session=s)
        except BaseException:
            if s is None:  # no transaction (local MongoDB): undo the claim by hand
                await db.payments.update_many(*unclaim)
            raise
        await db.payments.update_many(*unclaim, session=s)
    return {"cancelled": True}


OPENING_DATE = "2000-01-01"  # before every real entry
OPENING_PURPOSES = ("opening", "opening_fix")


async def _has_real_entries(db) -> bool:
    return bool(await db.payments.find_one({"purpose": {"$nin": list(OPENING_PURPOSES)}}, {"_id": 1}))


async def _opening_amounts(db, session=None) -> dict:
    out = {m: 0 for m in MODES}
    async for p in db.payments.find({"purpose": {"$in": list(OPENING_PURPOSES)}}, {"_id": 0}, session=session):
        if p.get("mode") in out:
            out[p["mode"]] += p["amount"] if p["direction"] == "in" else -p["amount"]
    return out


@router.get("/opening")
async def get_opening():
    """Opening Cash and GPay (with any corrections). locked: real entries
    exist, so a change is saved as a correction instead of replacing it."""
    db = db_manager.db
    return {**await _opening_amounts(db), "locked": await _has_real_entries(db)}


@router.put("/opening")
async def set_opening(body: OpeningCash):
    """Before the first real entry: replaces the opening balance. After it:
    adds a correction for the difference, so nothing is rewritten."""
    db = db_manager.db
    locked = await _has_real_entries(db)
    async with transaction() as s:
        current = await _opening_amounts(db, s)
        for mode in MODES:
            amount = getattr(body, mode)
            if not locked:
                await db.payments.delete_one({"id": f"opening-{mode}"}, session=s)
                if amount:
                    await cash.record(
                        db, "in", mode, amount, purpose="opening", note="Opening balance",
                        date=OPENING_DATE, payment_id=f"opening-{mode}", session=s,
                    )
                continue
            diff = amount - current[mode]
            if diff:
                await cash.record(
                    db, "in" if diff > 0 else "out", mode, abs(diff), purpose="opening_fix",
                    note=f"Opening balance corrected on {today()}: ₹{paise_to_rupees(current[mode])} → ₹{paise_to_rupees(amount)}",
                    date=OPENING_DATE, session=s,
                )
    return await get_opening()


@router.get("")
async def list_payments(
    date_from: str = "",
    date_to: str = "",
    mode: str = "",
    purpose: str = "",
    category: str = "",
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=2000),
):
    query = {}
    if date_from or date_to:
        query["date"] = {k: v for k, v in (("$gte", date_from), ("$lte", date_to)) if v}
    if mode:
        query["mode"] = mode
    if purpose:
        query["purpose"] = purpose
    if category:
        query["category"] = category
    cursor = db_manager.db.payments.find(query, {"_id": 0}).sort([("date", -1), ("created_at", -1)])
    return [p async for p in cursor.skip(skip).limit(limit)]


@router.get("/summary")
async def money_summary(date_from: str = "", date_to: str = ""):
    """Cash and GPay: money in, money out and balance, with a row per day."""
    db = db_manager.db
    date_to = date_to or today()
    date_from = date_from or date_to[:8] + "01"
    match = {"date": {"$gte": date_from, "$lte": date_to}, "purpose": {"$nin": list(OPENING_PURPOSES)},
             "direction": {"$in": ["in", "out"]}, "mode": {"$in": list(MODES)}}
    days = {}
    totals = {m: {"in": 0, "out": 0} for m in MODES}
    pipeline = [
        {"$match": match},
        {"$group": {"_id": {"date": "$date", "mode": "$mode", "direction": "$direction"}, "total": {"$sum": "$amount"}}},
    ]
    async for row in db.payments.aggregate(pipeline):
        key = row["_id"]
        day = days.setdefault(key["date"], {"date": key["date"], **{m: {"in": 0, "out": 0} for m in MODES}})
        day[key["mode"]][key["direction"]] += row["total"]
        totals[key["mode"]][key["direction"]] += row["total"]
    balance = await cash.balances(db, date_to)
    opening = await cash.balances(db, _day_before(date_from))
    return {
        "date_from": date_from, "date_to": date_to,
        "modes": {m: {**totals[m], "opening": opening[m], "balance": balance[m]} for m in MODES},
        "days": sorted(days.values(), key=lambda d: d["date"], reverse=True),
    }


def _day_before(iso_date: str) -> str:
    from datetime import date, timedelta

    return (date.fromisoformat(iso_date) - timedelta(days=1)).isoformat()
