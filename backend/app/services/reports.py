"""Home summary and reports. No profit report yet (later list)."""
from app.services import cash, stock
from app.services import categories as cat_service
from datetime import date, timedelta

from app.utils.dates import today
from app.utils.text import norm_key


# Money taken in from customers and retailers (not opening, owner money or transfers)
INCOME = ("repair", "sale", "retailer_payment")

LOW_STOCK = {"$expr": {"$and": [{"$gt": ["$low_limit", 0]}, {"$lte": ["$count", "$low_limit"]}]}}


async def home(db):
    """Everything the home screen shows, in one small request, in the
    client's order: money to collect, low stock, phones, Cash and GPay."""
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
    to_pay = 0  # what the shop owes suppliers (the phone menu shows it)
    async for s in db.suppliers.find({"balance": {"$gt": 0}}, {"_id": 0, "balance": 1}):
        to_pay += s["balance"]
    return {
        "to_collect": {"total": to_collect, "retailers": top_retailers},
        "to_pay": to_pay,
        "low_stock": {"count": low_count, "items": low_items},
        "repairs": counts,
        "money": await cash.balances(db),
        "date": today(),
        **await week(db),
    }


async def week(db):
    """The last 7 days, ending today: phones received and delivered and money
    taken in each day, plus today's money in by kind (Home hero and week strip)."""
    now = date.fromisoformat(today())
    days = [(now - timedelta(days=6 - i)).isoformat() for i in range(7)]
    out = {d: {"date": d, "received": 0, "delivered": 0, "money_in": 0} for d in days}
    span = {"$gte": days[0], "$lte": days[-1]}
    async for r in db.repairs.find({"date": span}, {"_id": 0, "date": 1}):
        out[r["date"]]["received"] += 1
    async for r in db.repairs.find({"status": "delivered", "delivered_date": span}, {"_id": 0, "delivered_date": 1}):
        out[r["delivered_date"]]["delivered"] += 1
    today_in = {k: 0 for k in INCOME}
    query = {"date": span, "direction": "in", "reversed": {"$ne": True}, "purpose": {"$in": list(INCOME)}}
    async for p in db.payments.find(query, {"_id": 0, "date": 1, "amount": 1, "purpose": 1}):
        out[p["date"]]["money_in"] += p["amount"]
        if p["date"] == now.isoformat():
            today_in[p["purpose"]] += p["amount"]
    return {"week": list(out.values()), "today_in": today_in}


async def stock_value(db):
    """Stock value at cost price, by part type, then mark."""
    cats = await cat_service.category_map(db)
    groups = {}
    total = 0
    async for r in db.stock.find({"count": {"$gt": 0}}, {"_id": 0}):
        pt = groups.setdefault(r["part_type"], {
            "part_type": r["part_type"], "label": cat_service.label_of(cats, r["part_type"]),
            "count": 0, "value": 0, "marks": {},
        })
        mark_name = r["mark"] or "-"
        mk = pt["marks"].setdefault(norm_key(mark_name), {"mark": mark_name, "count": 0, "value": 0})
        for g in (pt, mk):
            g["count"] += r["count"]
            g["value"] += r["total_cost"]
        total += r["total_cost"]
    out = []
    for pt in sorted(groups.values(), key=lambda g: -g["value"]):
        pt["marks"] = sorted(pt["marks"].values(), key=lambda m: -m["value"])
        out.append(pt)
    return {"total": total, "part_types": out}


async def loss_report(db, date_from: str, date_to: str):
    """Loss (quantity and amount at cost) by part type, mark and quality, by month."""
    cats = await cat_service.category_map(db)
    query = {"state": "loss"}
    if date_from or date_to:
        query["loss_date"] = {k: v for k, v in (("$gte", date_from), ("$lte", date_to)) if v}
    rows = {}
    total_qty = total_amount = 0
    async for d in db.damaged_parts.find(query, {"_id": 0}):
        month = (d.get("loss_date") or d["date"])[:7]
        key = (month, d["part_type"], norm_key(d["mark"]), norm_key(d["quality"]))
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


async def expenses_report(db, date_from: str, date_to: str):
    """Expenses by category, with a monthly total for each."""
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


async def outstanding(db):
    """What retailers owe the shop and what the shop owes suppliers."""
    retailers = [r async for r in db.retailers.find({"balance": {"$ne": 0}}, {"_id": 0, "name_key": 0}).sort("balance", -1)]
    suppliers = [s async for s in db.suppliers.find({"balance": {"$ne": 0}}, {"_id": 0, "name_key": 0}).sort("balance", -1)]
    return {
        "retailers": retailers, "retailers_total": sum(r["balance"] for r in retailers),
        "suppliers": suppliers, "suppliers_total": sum(s["balance"] for s in suppliers),
    }


async def low_stock(db):
    return [stock.with_avg(r) async for r in db.stock.find(LOW_STOCK, {"_id": 0}).sort("count", 1)]
