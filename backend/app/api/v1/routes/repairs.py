"""Repairs: intake with token and estimate, statuses, parts from stock,
delivery with the final amount and payment, and return without repair.

Statuses: received -> in_repair (optional note) -> ready -> delivered,
or returned (without repair: zero charge, parts go back to stock).

Amounts: `estimate` is what the owner told the customer at intake (for
information only). `parts_price` is the price-list total of the parts used,
kept as a suggestion. `total` is the final amount, set at delivery.
Direct customers are not saved and pay the final amount at delivery; a
lower final amount is a discount.
"""
import re
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api import deps
from app.api.v1.routes.catalog import price_for
from app.db.session import db_manager, transaction
from app.services import cash, crypto, ledger, stock
from app.core.errors import BusinessError
from app.services.counters import next_number
from app.utils.dates import now_iso, today
from app.utils.ids import new_id
from app.utils.text import clean

router = APIRouter(dependencies=[Depends(deps.get_owner)])

OPEN_STATUSES = ("received", "in_repair", "ready")
STATUS_LABELS = {
    "received": "Received", "in_repair": "In Repair", "ready": "Ready",
    "delivered": "Delivered", "returned": "Returned without repair",
}


class RepairIn(BaseModel):
    customer_type: str = "direct"  # direct or retailer
    retailer_id: Optional[str] = None
    customer_name: str = Field(default="", max_length=100)
    customer_phone: str = Field(default="", max_length=20)
    phone_model: str = Field(min_length=1, max_length=80)
    problem: str = Field(min_length=1, max_length=300)
    password: str = Field(default="", max_length=60)
    estimate: int = Field(default=0, ge=0)


class RepairUpdate(BaseModel):
    status: Optional[str] = None  # received, in_repair, ready
    note: Optional[str] = Field(default=None, max_length=300)
    estimate: Optional[int] = Field(default=None, ge=0)
    problem: Optional[str] = Field(default=None, max_length=300)


class PartIn(BaseModel):
    stock_id: str
    qty: int = Field(default=1, gt=0)


class DeliverIn(BaseModel):
    final_amount: Optional[int] = Field(default=None, ge=0)  # empty: the suggested amount
    paid_now: int = Field(default=0, ge=0)
    mode: str = "cash"


def public(repair: dict) -> dict:
    repair = dict(repair)
    repair["has_password"] = bool(repair.pop("password_enc", None))
    repair["status_label"] = STATUS_LABELS.get(repair["status"], repair["status"])
    repair.setdefault("estimate", 0)
    repair["parts_price"] = parts_price(repair.get("parts", []))
    repair["price_missing"] = any(p.get("price_missing") for p in repair.get("parts", []))
    repair["suggested_amount"] = repair["estimate"] or repair["parts_price"]
    return repair


async def load(db, repair_id: str, session=None) -> dict:
    repair = await db.repairs.find_one({"id": repair_id}, {"_id": 0}, session=session)
    if not repair:
        raise BusinessError("Repair not found", 404)
    return repair


def require_open(repair: dict):
    if repair["status"] not in OPEN_STATUSES:
        raise BusinessError(f"This repair is already {STATUS_LABELS[repair['status']].lower()}")


async def claim_close(db, repair_id: str, status: str, session):
    """First write of Deliver / Return: only one save can close the repair,
    even if the button is pressed twice or the request is sent again."""
    if not await db.repairs.find_one_and_update(
        {"id": repair_id, "status": {"$in": list(OPEN_STATUSES)}}, {"$set": {"status": status}}, session=session,
    ):
        raise BusinessError("This repair is already closed. Refresh to see it.", 409)


def history_entry(text: str) -> dict:
    return {"at": now_iso(), "text": text}


def parts_price(parts) -> int:
    return sum(p["price"] * p["qty"] for p in parts)


@router.post("")
async def create_repair(body: RepairIn):
    db = db_manager.db
    if body.customer_type not in ("direct", "retailer"):
        raise BusinessError("Customer type must be direct or retailer")
    retailer = None
    if body.customer_type == "retailer":
        if not body.retailer_id:
            raise BusinessError("Choose the retailer")
        retailer = await ledger.get_party(db, "retailer", body.retailer_id)
    elif not clean(body.customer_name):
        raise BusinessError("Customer name is needed")

    async with transaction() as s:
        token = await next_number(db, "repair_token", s)
        repair = {
            "id": new_id(), "token": token, "customer_type": body.customer_type,
            "retailer_id": retailer["id"] if retailer else None,
            "retailer_name": retailer["name"] if retailer else None,
            "customer_name": clean(body.customer_name) or (retailer["name"] if retailer else ""),
            "customer_phone": clean(body.customer_phone) or (retailer.get("mobile", "") if retailer else ""),
            "phone_model": clean(body.phone_model), "problem": clean(body.problem),
            "password_enc": crypto.encrypt(body.password) if body.password else None,
            "status": "received", "note": None, "parts": [], "estimate": body.estimate, "total": 0,
            "paid_now": 0, "mode": None, "date": today(), "created_at": now_iso(),
            "delivered_at": None, "history": [history_entry("Received")],
        }
        await db.repairs.insert_one(dict(repair), session=s)
    return public(repair)


@router.get("")
async def list_repairs(
    status: str = "",
    q: str = "",
    retailer_id: str = "",
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
):
    query = {}
    if status == "open":
        query["status"] = {"$in": list(OPEN_STATUSES)}
    elif status:
        query["status"] = status
    if retailer_id:
        query["retailer_id"] = retailer_id
    if q:
        text = clean(q)
        ors = [{f: {"$regex": re.escape(text), "$options": "i"}} for f in ("customer_name", "customer_phone", "phone_model", "retailer_name")]
        if text.isdigit():
            ors.append({"token": int(text)})
        query["$or"] = ors
    cursor = db_manager.db.repairs.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    return [public(r) async for r in cursor]


@router.get("/counts")
async def repair_counts():
    out = {k: 0 for k in STATUS_LABELS}
    async for row in db_manager.db.repairs.aggregate([{"$group": {"_id": "$status", "n": {"$sum": 1}}}]):
        out[row["_id"]] = row["n"]
    return out


@router.get("/{repair_id}")
async def get_repair(repair_id: str):
    return public(await load(db_manager.db, repair_id))


@router.get("/{repair_id}/password")
async def show_password(repair_id: str):
    repair = await load(db_manager.db, repair_id)
    return {"password": crypto.decrypt(repair.get("password_enc"))}


@router.patch("/{repair_id}")
async def update_repair(repair_id: str, body: RepairUpdate):
    db = db_manager.db
    repair = await load(db, repair_id)
    require_open(repair)
    changes, notes = {}, []
    if body.status is not None:
        if body.status not in OPEN_STATUSES:
            raise BusinessError("Use Deliver or Return for that")
        if body.status != repair["status"]:
            changes["status"] = body.status
            notes.append(STATUS_LABELS[body.status])
    if body.note is not None:
        changes["note"] = clean(body.note) or None
        if changes["note"]:
            notes.append(f"Note: {changes['note']}")
    if body.problem is not None and clean(body.problem):
        changes["problem"] = clean(body.problem)
    if body.estimate is not None and body.estimate != repair.get("estimate", 0):
        changes["estimate"] = body.estimate
        notes.append("Estimate changed")
    if changes:
        update = {"$set": changes}
        if notes:
            update["$push"] = {"history": {"$each": [history_entry(n) for n in notes]}}
        await db.repairs.update_one({"id": repair_id}, update)
    return public(await load(db, repair_id))


@router.post("/{repair_id}/parts")
async def add_part(repair_id: str, body: PartIn):
    """Takes the part from stock now; its cost is saved on the job."""
    db = db_manager.db
    repair = await load(db, repair_id)
    require_open(repair)
    row = await stock.get_row(db, body.stock_id)
    await stock.check_available(db, {body.stock_id: body.qty})
    price = await price_for(db, row, repair["customer_type"]) or 0
    part_id = new_id()
    async with transaction() as s:
        h = await stock.change_stock(db, body.stock_id, -body.qty, reason="repair", ref_type="repair_part",
                                     ref_id=part_id, note=f"Token #{repair['token']}", session=s)
        part = {"id": part_id, "stock_id": body.stock_id, "label": row["label"], "qty": body.qty,
                "cost": -h["cost"], "price": price, "price_missing": price == 0}
        await db.repairs.update_one(
            {"id": repair_id}, {"$push": {"parts": part, "history": history_entry(f"Part added: {row['label']}")}}, session=s,
        )
    return public(await load(db, repair_id))


@router.delete("/{repair_id}/parts/{part_id}")
async def remove_part(repair_id: str, part_id: str):
    """Puts the part back into stock at the cost it left with."""
    db = db_manager.db
    repair = await load(db, repair_id)
    require_open(repair)
    part = next((p for p in repair["parts"] if p["id"] == part_id), None)
    if not part:
        raise BusinessError("Part not found on this repair", 404)
    async with transaction() as s:
        await _return_part(db, repair, part, "Part removed", s)
        await db.repairs.update_one(
            {"id": repair_id}, {"$pull": {"parts": {"id": part_id}}, "$push": {"history": history_entry(f"Part removed: {part['label']}")}}, session=s,
        )
    return public(await load(db, repair_id))


async def _return_part(db, repair, part, why, session):
    await stock.change_stock(db, part["stock_id"], part["qty"], cost=part["cost"], reason="repair_return",
                             ref_type="repair_part", ref_id=part["id"], note=f"{why}, token #{repair['token']}", session=session)


@router.post("/{repair_id}/deliver")
async def deliver(repair_id: str, body: DeliverIn):
    db = db_manager.db
    repair = await load(db, repair_id)
    require_open(repair)
    total = body.final_amount if body.final_amount is not None else public(repair)["suggested_amount"]
    if body.paid_now > total:
        raise BusinessError("Paid now is more than the final amount")
    if repair["customer_type"] == "direct" and body.paid_now != total:
        raise BusinessError("Direct customers pay the final amount at delivery. For a discount, lower the final amount.")
    if body.paid_now:
        cash.check_mode(body.mode)

    balance_before = balance_after = None
    async with transaction() as s:
        await claim_close(db, repair_id, "delivered", s)
        if repair["customer_type"] == "retailer":
            line = await ledger.add_line(db, "retailer", repair["retailer_id"], total, kind="repair", ref_type="repair",
                                         ref_id=repair_id, note=f"Repair token #{repair['token']} ({repair['phone_model']})",
                                         session=s) if total else None
            balance_before = (line["balance_after"] - total) if line else (await ledger.get_party(db, "retailer", repair["retailer_id"], s))["balance"]
            balance_after = line["balance_after"] if line else balance_before
            if body.paid_now:
                line = await ledger.add_line(db, "retailer", repair["retailer_id"], -body.paid_now, kind="payment",
                                             ref_type="repair", ref_id=repair_id, note=f"Paid for token #{repair['token']}",
                                             mode=body.mode, session=s)
                balance_after = line["balance_after"]
        if body.paid_now:
            await cash.record(db, "in", body.mode, body.paid_now, purpose="repair",
                              party_type="retailer" if repair["customer_type"] == "retailer" else None,
                              party_id=repair.get("retailer_id"), party_name=repair.get("retailer_name") or repair["customer_name"],
                              ref_type="repair", ref_id=repair_id, note=f"Repair token #{repair['token']}", session=s)
        await db.repairs.update_one(
            {"id": repair_id},
            {"$set": {"status": "delivered", "total": total, "paid_now": body.paid_now, "mode": body.mode if body.paid_now else None,
                      "delivered_at": now_iso(), "delivered_date": today()},
             "$push": {"history": history_entry("Delivered")}},
            session=s,
        )
    out = public(await load(db, repair_id))
    out["balance_before"] = balance_before
    out["balance_after"] = balance_after
    return out


@router.post("/{repair_id}/return")
async def return_without_repair(repair_id: str):
    """Zero charge; every part goes back into stock."""
    db = db_manager.db
    repair = await load(db, repair_id)
    require_open(repair)
    async with transaction() as s:
        await claim_close(db, repair_id, "returned", s)
        for part in repair["parts"]:
            await _return_part(db, repair, part, "Returned without repair", s)
        await db.repairs.update_one(
            {"id": repair_id},
            {"$set": {"status": "returned", "parts": [], "returned_parts": repair["parts"], "total": 0,
                      "paid_now": 0, "delivered_at": now_iso(), "delivered_date": today()},
             "$push": {"history": history_entry("Returned without repair")}},
            session=s,
        )
    return public(await load(db, repair_id))
