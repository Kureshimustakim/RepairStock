"""Sales bills (parts to retailers only) and purchase bills (from
suppliers). One bill holds several parts. One save changes stock, the
ledger and money together, or nothing."""
import re
from typing import List

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api import deps
from app.db.session import db_manager, transaction
from app.services import cash, ledger, reversal, stock
from app.core.errors import BusinessError
from app.services.counters import next_number
from app.utils.dates import now_iso, today
from app.utils.ids import new_id
from app.utils.text import clean


class SaleLine(BaseModel):
    stock_id: str
    qty: int = Field(gt=0)
    rate: int = Field(ge=0)  # paise per piece


class SaleIn(BaseModel):
    retailer_id: str
    lines: List[SaleLine] = Field(min_length=1)
    paid_now: int = Field(default=0, ge=0)
    mode: str = "cash"
    note: str = Field(default="", max_length=200)


class PurchaseLine(BaseModel):
    stock_id: str
    qty: int = Field(gt=0)
    cost: int = Field(ge=0)  # paise per piece


class PurchaseIn(BaseModel):
    supplier_id: str
    lines: List[PurchaseLine] = Field(min_length=1)
    paid_now: int = Field(default=0, ge=0)
    mode: str = "cash"
    bill_ref: str = Field(default="", max_length=50)  # supplier's own bill number
    note: str = Field(default="", max_length=200)


def _check_paid(paid_now: int, total: int, mode: str):
    if paid_now > total:
        raise BusinessError("Paid now is more than the bill total")
    if paid_now:
        cash.check_mode(mode)


sales_router = APIRouter(dependencies=[Depends(deps.get_owner)])
purchases_router = APIRouter(dependencies=[Depends(deps.get_owner)])


async def claim_cancel(collection, doc_id: str, session):
    """First write of a cancel: only one save can cancel the bill."""
    if not await collection.find_one_and_update(
        {"id": doc_id, "status": {"$ne": "cancelled"}}, {"$set": {"status": "cancelled", "cancelled_at": now_iso()}}, session=session,
    ):
        raise BusinessError("Already cancelled. Refresh to see it.", 409)


@sales_router.post("")
async def create_sale(body: SaleIn):
    db = db_manager.db
    retailer = await ledger.get_party(db, "retailer", body.retailer_id)
    needs = {}
    for line in body.lines:
        needs[line.stock_id] = needs.get(line.stock_id, 0) + line.qty
    await stock.check_available(db, needs)
    total = sum(line.qty * line.rate for line in body.lines)
    _check_paid(body.paid_now, total, body.mode)

    sale_id = new_id()
    async with transaction() as s:
        bill_no = await next_number(db, "sale_bill", s)
        lines = []
        for line in body.lines:
            h = await stock.change_stock(db, line.stock_id, -line.qty, reason="sale", ref_type="sale", ref_id=sale_id, session=s)
            lines.append({
                "stock_id": line.stock_id, "label": h["label"], "qty": line.qty, "rate": line.rate,
                "amount": line.qty * line.rate, "cost": -h["cost"],
            })
        sale = {
            "id": sale_id, "bill_no": bill_no, "retailer_id": retailer["id"], "retailer_name": retailer["name"],
            "retailer_mobile": retailer.get("mobile"), "lines": lines, "total": total, "paid_now": body.paid_now,
            "mode": body.mode if body.paid_now else None, "note": clean(body.note) or None, "status": "active",
            "date": today(), "created_at": now_iso(),
        }
        await db.sales.insert_one(dict(sale), session=s)
        line = await ledger.add_line(db, "retailer", retailer["id"], total, kind="sale", ref_type="sale", ref_id=sale_id,
                                     note=f"Bill #{bill_no}", session=s)
        balance_before = line["balance_after"] - total
        if body.paid_now:
            await cash.record(db, "in", body.mode, body.paid_now, purpose="sale", party_type="retailer",
                              party_id=retailer["id"], party_name=retailer["name"], ref_type="sale", ref_id=sale_id,
                              note=f"Bill #{bill_no}", session=s)
            line = await ledger.add_line(db, "retailer", retailer["id"], -body.paid_now, kind="payment", ref_type="sale",
                                         ref_id=sale_id, note=f"Paid on bill #{bill_no}", mode=body.mode, session=s)
    sale["balance_before"] = balance_before
    sale["balance_after"] = line["balance_after"]
    return sale


def bill_query(party_field: str, name_field: str, party_id: str, q: str, date_from: str, date_to: str, status: str) -> dict:
    """Filters for the Bills screen: bill number or party name, dates, status."""
    query = {party_field: party_id} if party_id else {}
    q = clean(q).lstrip("#")
    if q:
        name = {name_field: {"$regex": re.escape(q), "$options": "i"}}
        query["$or"] = [name, {"bill_ref": {"$regex": re.escape(q), "$options": "i"}}]  # supplier's bill number
        if q.isdigit():
            query["$or"].append({"bill_no": int(q)})
    if date_from or date_to:
        query["date"] = {k: v for k, v in (("$gte", date_from), ("$lte", date_to)) if v}
    if status == "cancelled":
        query["status"] = "cancelled"
    elif status == "active":
        query["status"] = {"$ne": "cancelled"}
    return query


@sales_router.get("")
async def list_sales(retailer_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = "",
                     skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000)):
    query = bill_query("retailer_id", "retailer_name", retailer_id, q, date_from, date_to, status)
    cursor = db_manager.db.sales.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    return [s async for s in cursor]


@sales_router.get("/{sale_id}")
async def get_sale(sale_id: str):
    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise BusinessError("Bill not found", 404)
    return sale


@sales_router.post("/{sale_id}/cancel")
async def cancel_sale(sale_id: str):
    db = db_manager.db
    sale = await get_sale(sale_id)
    if sale["status"] == "cancelled":
        raise BusinessError("Already cancelled")
    async with transaction() as s:
        await claim_cancel(db.sales, sale_id, s)
        try:
            await reversal.reverse_ref(db, "sale", sale_id, note=f"Bill #{sale['bill_no']} cancelled", session=s)
        except BaseException:
            if s is None:  # no transaction (local MongoDB): undo the claim by hand
                await db.sales.update_one({"id": sale_id}, {"$set": {"status": sale["status"]}, "$unset": {"cancelled_at": ""}})
            raise
    return {"cancelled": True}


@purchases_router.post("")
async def create_purchase(body: PurchaseIn):
    db = db_manager.db
    supplier = await ledger.get_party(db, "supplier", body.supplier_id)
    for line in body.lines:
        await stock.get_row(db, line.stock_id)
    total = sum(line.qty * line.cost for line in body.lines)
    _check_paid(body.paid_now, total, body.mode)

    purchase_id = new_id()
    async with transaction() as s:
        bill_no = await next_number(db, "purchase_bill", s)
        lines = []
        for line in body.lines:
            h = await stock.change_stock(db, line.stock_id, line.qty, cost=line.qty * line.cost, reason="purchase",
                                         ref_type="purchase", ref_id=purchase_id, session=s)
            lines.append({"stock_id": line.stock_id, "label": h["label"], "qty": line.qty, "cost": line.cost,
                          "amount": line.qty * line.cost})
        purchase = {
            "id": purchase_id, "bill_no": bill_no, "bill_ref": clean(body.bill_ref) or None,
            "supplier_id": supplier["id"], "supplier_name": supplier["name"], "lines": lines, "total": total,
            "paid_now": body.paid_now, "mode": body.mode if body.paid_now else None, "note": clean(body.note) or None,
            "status": "active", "date": today(), "created_at": now_iso(),
        }
        await db.purchases.insert_one(dict(purchase), session=s)
        # The ledger always shows the purchase and the payment, even when paid in full.
        line = await ledger.add_line(db, "supplier", supplier["id"], total, kind="purchase", ref_type="purchase",
                                     ref_id=purchase_id, note=f"Purchase #{bill_no}", session=s)
        if body.paid_now:
            await cash.record(db, "out", body.mode, body.paid_now, purpose="purchase", party_type="supplier",
                              party_id=supplier["id"], party_name=supplier["name"], ref_type="purchase",
                              ref_id=purchase_id, note=f"Purchase #{bill_no}", session=s)
            line = await ledger.add_line(db, "supplier", supplier["id"], -body.paid_now, kind="payment",
                                         ref_type="purchase", ref_id=purchase_id, note=f"Paid on purchase #{bill_no}",
                                         mode=body.mode, session=s)
    purchase["balance_after"] = line["balance_after"]
    return purchase


@purchases_router.get("")
async def list_purchases(supplier_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = "",
                         skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000)):
    query = bill_query("supplier_id", "supplier_name", supplier_id, q, date_from, date_to, status)
    cursor = db_manager.db.purchases.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    return [p async for p in cursor]


@purchases_router.get("/{purchase_id}")
async def get_purchase(purchase_id: str):
    purchase = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not purchase:
        raise BusinessError("Purchase not found", 404)
    return purchase


@purchases_router.post("/{purchase_id}/cancel")
async def cancel_purchase(purchase_id: str):
    db = db_manager.db
    purchase = await get_purchase(purchase_id)
    if purchase["status"] == "cancelled":
        raise BusinessError("Already cancelled")
    async with transaction() as s:
        await claim_cancel(db.purchases, purchase_id, s)
        try:
            await reversal.reverse_ref(db, "purchase", purchase_id, note=f"Purchase #{purchase['bill_no']} cancelled", session=s)
        except BaseException:
            if s is None:  # no transaction (local MongoDB): undo the claim by hand
                await db.purchases.update_one({"id": purchase_id}, {"$set": {"status": purchase["status"]}, "$unset": {"cancelled_at": ""}})
            raise
    return {"cancelled": True}
