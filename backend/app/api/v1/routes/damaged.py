"""Damaged parts. States: loss (deducted, counted as loss), waiting
(deducted, waiting for a replacement from the supplier, not yet a loss)
and replaced (the new piece came back into stock)."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api import deps
from app.db.session import db_manager, transaction
from app.services import ledger, stock
from app.core.errors import BusinessError
from app.utils.dates import now_iso, today
from app.utils.ids import new_id
from app.utils.text import clean

router = APIRouter(dependencies=[Depends(deps.get_owner)])


class DamagedIn(BaseModel):
    stock_id: str
    qty: int = Field(default=1, gt=0)
    reason: str = Field(default="", max_length=200)
    state: str = "loss"  # loss or waiting
    supplier_id: Optional[str] = None
    note: str = Field(default="", max_length=200)


async def load(db, damaged_id: str) -> dict:
    doc = await db.damaged_parts.find_one({"id": damaged_id}, {"_id": 0})
    if not doc:
        raise BusinessError("Entry not found", 404)
    return doc


@router.post("")
async def add_damaged(body: DamagedIn):
    db = db_manager.db
    if body.state not in ("loss", "waiting"):
        raise BusinessError("State must be Loss or Waiting for replacement")
    row = await stock.get_row(db, body.stock_id)
    await stock.check_available(db, {body.stock_id: body.qty})
    supplier = None
    if body.state == "waiting":
        if not body.supplier_id:
            raise BusinessError("Choose the supplier who will replace it")
        supplier = await ledger.get_party(db, "supplier", body.supplier_id)
    doc_id = new_id()
    async with transaction() as s:
        h = await stock.change_stock(db, body.stock_id, -body.qty, reason="damaged", ref_type="damaged",
                                     ref_id=doc_id, note=clean(body.reason) or None, session=s)
        doc = {
            "id": doc_id, "stock_id": row["id"], "label": row["label"], "company": row.get("company", ""),
            "model_name": row["model_name"],
            "part_type": row["part_type"], "mark": row["mark"], "quality": row["quality"], "qty": body.qty,
            "cost": -h["cost"], "reason": clean(body.reason) or None, "state": body.state,
            "supplier_id": supplier["id"] if supplier else None, "supplier_name": supplier["name"] if supplier else None,
            "note": clean(body.note) or None, "date": today(), "created_at": now_iso(), "loss_date": today() if body.state == "loss" else None,
        }
        await db.damaged_parts.insert_one(dict(doc), session=s)
    return doc


async def fill_company(db):
    """Entries saved before the company was stored: copy company, model and
    label from their stock row (once)."""
    async for d in db.damaged_parts.find({"company": {"$exists": False}}, {"_id": 0, "id": 1, "stock_id": 1}):
        row = await db.stock.find_one({"id": d["stock_id"]}, {"_id": 0, "company": 1, "model_name": 1, "label": 1})
        fix = {"company": (row or {}).get("company", "")}
        if row:
            fix.update(model_name=row["model_name"], label=row["label"])
        await db.damaged_parts.update_one({"id": d["id"]}, {"$set": fix})


@router.get("")
async def list_damaged(state: str = "", skip: int = Query(0, ge=0), limit: int = Query(200, ge=1, le=1000)):
    await fill_company(db_manager.db)
    query = {"state": state} if state else {}
    cursor = db_manager.db.damaged_parts.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    return [d async for d in cursor]


@router.post("/{damaged_id}/replaced")
async def mark_replaced(damaged_id: str):
    """The supplier's replacement arrived: the pieces go back into stock."""
    db = db_manager.db
    doc = await load(db, damaged_id)
    if doc["state"] != "waiting":
        raise BusinessError("Only parts waiting for replacement can be marked replaced")
    async with transaction() as s:
        if not await db.damaged_parts.find_one_and_update(
            {"id": damaged_id, "state": "waiting"}, {"$set": {"state": "replaced", "replaced_at": now_iso()}}, session=s,
        ):
            raise BusinessError("Already done. Refresh to see it.", 409)
        await stock.change_stock(db, doc["stock_id"], doc["qty"], cost=doc["cost"], reason="replaced",
                                 ref_type="damaged_replaced", ref_id=damaged_id, note="Replacement received", session=s)
    return await load(db, damaged_id)


@router.post("/{damaged_id}/loss")
async def mark_loss(damaged_id: str):
    """The supplier will not replace it: it becomes a loss."""
    db = db_manager.db
    doc = await load(db, damaged_id)
    if doc["state"] != "waiting":
        raise BusinessError("Only parts waiting for replacement can be turned into a loss")
    done = await db.damaged_parts.update_one({"id": damaged_id, "state": "waiting"}, {"$set": {"state": "loss", "loss_date": today()}})
    if not done.modified_count:
        raise BusinessError("Already done. Refresh to see it.", 409)
    return await load(db, damaged_id)
