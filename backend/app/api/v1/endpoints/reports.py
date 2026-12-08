"""Home summary and reports. No profit report yet (later list)."""
from fastapi import APIRouter, Depends

from app.api import deps
from app.db.session import db_manager
from app.services import cash, stock
from app.services import categories as cat_service
from app.services.common import today

router = APIRouter(dependencies=[Depends(deps.get_owner)])

LOW_STOCK = {"$expr": {"$and": [{"$gt": ["$low_limit", 0]}, {"$lte": ["$count", "$low_limit"]}]}}


@router.get("/home")
async def home():
    """Everything the home screen shows, in one small request, in the
    client's order: money to collect, low stock, phones, Cash and GPay."""
    db = db_manager.db
    to_collect = 0
    top_retailers = []
    async for r in db.retailers.find({"balance": {"$gt": 0}}, {"_id": 0, "id": 1, "name": 1, "balance": 1}).sort("balance", -1):
        to_collect += r["balance"]
        if len(top_retailers) < 5:
            top_retailers.append(r)
    low_count = await db.stock.count_documents(LOW_STOCK)
    low_items = [r async for r in db.stock.find(LOW_STOCK, {"_id": 0, "id": 1, "label": 1, "count": 1, "low_limit": 1}).sort("count", 1).limit(5)]
    counts = {"received": 0, "in_repair": 0, "ready": 0}
    async for row in db.repairs.aggregate([
        {"$match": {"status": {"$in": list(counts)}}}, {"$group": {"_id": "$status", "n": {"$sum": 1}}},
    ]):
        counts[row["_id"]] = row["n"]
    return {
        "to_collect": {"total": to_collect, "retailers": top_retailers},
        "low_stock": {"count": low_count, "items": low_items},
        "repairs": counts,
        "money": await cash.balances(db),
        "date": today(),
    }


@router.get("/stock-value")
async def stock_value():
    """Stock value at cost price, by part type, then mark."""
    db = db_manager.db
    cats = await cat_service.category_map(db)
    groups = {}
    total = 0
    async for r in db.stock.find({"count": {"$gt": 0}}, {"_id": 0}):
        pt = groups.setdefault(r["part_type"], {
            "part_type": r["part_type"], "label": cat_service.label_of(cats, r["part_type"]),
            "count": 0, "value": 0, "marks": {},
        })
        mark_name = r["mark"] or "-"
        mk = pt["marks"].setdefault(mark_name, {"mark": mark_name, "count": 0, "value": 0})
        for g in (pt, mk):
            g["count"] += r["count"]
            g["value"] += r["total_cost"]
        total += r["total_cost"]
    out = []
    for pt in sorted(groups.values(), key=lambda g: -g["value"]):
        pt["marks"] = sorted(pt["marks"].values(), key=lambda m: -m["value"])
        out.append(pt)
    return {"total": total, "part_types": out}


@router.get("/loss")
async def loss_report(date_from: str = "", date_to: str = ""):
    """Loss (quantity and amount at cost) by part type, mark and quality, by month."""
    db = db_manager.db
    cats = await cat_service.category_map(db)
    query = {"state": "loss"}
    if date_from or date_to:
        query["loss_date"] = {k: v for k, v in (("$gte", date_from), ("$lte", date_to)) if v}
    rows = {}
    total_qty = total_amount = 0
    async for d in db.damaged_parts.find(query, {"_id": 0}):
        month = (d.get("loss_date") or d["date"])[:7]
        key = (month, d["part_type"], d["mark"], d["quality"])
        row = rows.setdefault(key, {
            "month": month, "part_type": d["part_type"],
            "part_label": cat_service.label_of(cats, d["part_type"]),
            "mark": d["mark"], "quality": d["quality"], "qty": 0, "amount": 0,
        })
        row["qty"] += d["qty"]
        row["amount"] += d["cost"]
        total_qty += d["qty"]
        total_amount += d["cost"]
    waiting = [d async for d in db.damaged_parts.find({"state": "waiting"}, {"_id": 0}).sort("created_at", -1)]
    return {
        "rows": sorted(rows.values(), key=lambda r: (r["month"], -r["amount"]), reverse=True),
        "total_qty": total_qty, "total_amount": total_amount, "waiting": waiting,
    }


@router.get("/expenses")
async def expenses_report(date_from: str = "", date_to: str = ""):
    """Expenses by category, with a monthly total for each."""
    db = db_manager.db
    match = {"purpose": "expense", "reversed": False}
    if date_from or date_to:
        match["date"] = {k: v for k, v in (("$gte", date_from), ("$lte", date_to)) if v}
    months = {}
    categories = {}
    async for row in db.payments.aggregate([
        {"$match": match},
        {"$group": {"_id": {"month": {"$substr": ["$date", 0, 7]}, "category": "$category"}, "total": {"$sum": "$amount"}}},
    ]):
        month, category = row["_id"]["month"], row["_id"]["category"]
        months.setdefault(month, {"month": month, "total": 0, "categories": {}})
        months[month]["categories"][category] = row["total"]
        months[month]["total"] += row["total"]
        categories[category] = categories.get(category, 0) + row["total"]
    return {
        "months": sorted(months.values(), key=lambda m: m["month"], reverse=True),
        "categories": categories,
        "total": sum(categories.values()),
    }


@router.get("/outstanding")
async def outstanding():
    """What retailers owe the shop and what the shop owes suppliers."""
    db = db_manager.db
    retailers = [r async for r in db.retailers.find({"balance": {"$ne": 0}}, {"_id": 0, "name_key": 0}).sort("balance", -1)]
    suppliers = [s async for s in db.suppliers.find({"balance": {"$ne": 0}}, {"_id": 0, "name_key": 0}).sort("balance", -1)]
    return {
        "retailers": retailers, "retailers_total": sum(r["balance"] for r in retailers),
        "suppliers": suppliers, "suppliers_total": sum(s["balance"] for s in suppliers),
    }


@router.get("/low-stock")
async def low_stock():
    return [stock.with_avg(r) async for r in db_manager.db.stock.find(LOW_STOCK, {"_id": 0}).sort("count", 1)]
