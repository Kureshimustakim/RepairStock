"""Categories, phone models (company + model), stock rows and the price list.

Stock item = company + model + category + mark + quality. Which of mark and
quality a category uses is set per category (Display: both, Battery: mark).
Price = company + model + category + quality (not mark), with separate
Retailer and Direct prices, each part price + fitting.

Capital letters never make a second name: "mercury" is saved as "Mercury" when
the shop has that already (known_names), and Edit name puts the capitals right
on every part (_fix_capitals).
"""
import re
from typing import Optional

from pymongo import ReturnDocument, UpdateOne
from pymongo.collation import Collation

from app.db.session import transaction
from app.services import categories as cat_service
from app.services import stock as stock_service
from app.core.constants import EXPENSE_CATEGORIES
from app.core.errors import BusinessError
from app.utils.dates import now_iso
from app.utils.ids import new_id
from app.utils.text import clean, norm_key, part_label
from app.schemas.catalog import StockDetails, CategoryIn, CategoryUpdate, ModelIn, PartsIn, PriceIn, StockAdjust, StockIn, StockUpdate


# For sorting: "iPhone" stands between "Infinix" and "Oppo", not after "Vivo"
ANY_CAPITALS = Collation(locale="en", strength=2)


async def normalise_part(db, part_type: str, mark: str = "", quality: str = "", session=None):
    """Drops mark / quality when the category does not use them."""
    cat = await cat_service.get_category(db, part_type, session)
    return cat, *used_names(cat, mark, quality)


def used_names(cat: dict, mark: str, quality: str) -> tuple:
    return clean(mark) if cat["has_mark"] else "", clean(quality) if cat["has_quality"] else ""


def model_key_of(company: str, model: str) -> str:
    return norm_key(f"{company} {model}")


async def known_names(db, session=None) -> dict:
    """How the shop writes its names: {"company": {"oppo": "Oppo"}, "mark": {...},
    "quality": {...}}. Of two spellings the older one counts."""
    names = {"company": {}, "mark": {}, "quality": {}}
    for coll, fields in ((db.phone_models, ["company"]), (db.stock, ["mark", "quality"]), (db.prices, ["quality"])):
        groups = coll.aggregate([
            {"$group": {"_id": {f: f"${f}" for f in fields}, "first": {"$min": "$created_at"}}},
            {"$sort": {"first": 1, "_id": 1}},
        ], session=session)
        async for g in groups:
            for f in fields:
                as_known(names, f, g["_id"].get(f))
    return names


def as_known(names: dict, field: str, value) -> str:
    """The spelling the shop has already. A new name stays as typed, and counts
    as known for the rest of this save."""
    value = clean(value)
    return names[field].setdefault(norm_key(value), value) if value else ""


def new_model(company: str, model: str) -> dict:
    """A new phone model, as it is stored."""
    return {"id": new_id(), "company": company, "company_key": norm_key(company), "model": model,
            "name": f"{company} {model}", "key": model_key_of(company, model), "created_at": now_iso()}


async def ensure_model(db, company: str, model: str, session=None, names=None) -> dict:
    company, model = clean(company), clean(model)
    if not company:
        raise BusinessError("Company is needed (e.g. Vivo)")
    if not model:
        raise BusinessError("Model is needed (e.g. Y200)")
    key = model_key_of(company, model)
    known = await db.phone_models.find_one({"key": key}, {"_id": 0}, session=session)
    if known:
        return known
    company = as_known(names or await known_names(db, session), "company", company)
    return await db.phone_models.find_one_and_update(
        {"key": key},
        {"$setOnInsert": new_model(company, model)},
        upsert=True,
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
        session=session,
    )


def stock_key(model_key, part_type, mark, quality):
    return "|".join([model_key, part_type, norm_key(mark), norm_key(quality)])


def price_key(model_key, part_type, quality):
    return "|".join([model_key, part_type, norm_key(quality)])


def new_stock(m: dict, cat: dict, mark: str, quality: str, low_limit=0) -> dict:
    """A new part of model m, as it is stored, still without pieces."""
    return {
        "id": new_id(), "key": stock_key(m["key"], cat["key"], mark, quality), "model_id": m["id"], "company": m["company"],
        "company_key": m["company_key"], "model_name": m["model"], "model_key": m["key"], "part_type": cat["key"],
        "mark": mark, "quality": quality, "label": part_label(m["company"], m["model"], cat["label"], mark, quality),
        "count": 0, "total_cost": 0, "low_limit": max(0, int(low_limit or 0)), "created_at": now_iso(),
    }


async def find_or_create_stock(db, company, model, part_type, mark="", quality="", low_limit=0, session=None, names=None) -> dict:
    """names: known_names(), given by a save of many parts so it is read once."""
    cat, mark, quality = await normalise_part(db, part_type, mark, quality, session)
    row = await db.stock.find_one({"key": stock_key(model_key_of(company, model), part_type, mark, quality)}, {"_id": 0}, session=session)
    if row:
        return row
    names = names or await known_names(db, session)
    m = await ensure_model(db, company, model, session, names)
    mark, quality = as_known(names, "mark", mark), as_known(names, "quality", quality)
    doc = new_stock(m, cat, mark, quality, low_limit)
    return await db.stock.find_one_and_update(
        {"key": doc["key"]},
        {"$setOnInsert": doc},
        upsert=True,
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
        session=session,
    )


async def price_for(db, row: dict, customer_type: str) -> Optional[int]:
    """Total price (part + fitting) of a stock row for retailer or direct,
    or None when the price list has no entry."""
    doc = await db.prices.find_one({"key": price_key(row["model_key"], row["part_type"], row.get("quality", ""))}, {"_id": 0})
    if not doc:
        return None
    side = doc.get(customer_type) or {}
    return int(side.get("part", 0)) + int(side.get("fitting", 0))


async def part_price_for(db, row: dict, customer_type: str) -> Optional[int]:
    doc = await db.prices.find_one({"key": price_key(row["model_key"], row["part_type"], row.get("quality", ""))}, {"_id": 0})
    if not doc:
        return None
    return int((doc.get(customer_type) or {}).get("part", 0))


async def meta(db):
    names = await known_names(db)
    companies, marks, qualities = (sorted(names[f].values(), key=str.lower) for f in ("company", "mark", "quality"))
    return {
        "part_types": await cat_service.list_categories(db),
        "expense_categories": EXPENSE_CATEGORIES,
        "companies": companies,
        "marks": marks or ["Mercury", "Ticon", "FLYCDI"],
        "qualities": qualities or ["AAA", "OLED", "AMOLED"],
    }


async def _category_in_use(db, key: str) -> bool:
    return bool(await db.stock.find_one({"part_type": key}, {"_id": 1}) or await db.prices.find_one({"part_type": key}, {"_id": 1}))


async def list_categories(db):
    out = []
    for c in await cat_service.list_categories(db):
        out.append({**c, "in_use": await _category_in_use(db, c["key"])})
    return out


async def add_category(db, body: CategoryIn):
    label = clean(body.label)
    cats = await cat_service.list_categories(db)
    if any(norm_key(c["label"]) == norm_key(label) for c in cats):
        raise BusinessError(f"{label} already exists")
    key = cat_service.new_key(label)
    while any(c["key"] == key for c in cats):
        key += "_2"
    doc = {"key": key, "label": label, "has_mark": body.has_mark, "has_quality": body.has_quality,
           "order": max([c.get("order", 0) for c in cats] or [0]) + 1, "created_at": now_iso()}
    await db.categories.insert_one(dict(doc))
    return doc


async def update_category(db, key: str, body: CategoryUpdate):
    """Rename always works (stock and price names follow). Mark / Quality
    can only be switched while no stock or price uses the category."""
    cat = await cat_service.get_category(db, key)
    changes = {}
    if body.label is not None and clean(body.label) != cat["label"]:
        label = clean(body.label)
        others = [c for c in await cat_service.list_categories(db) if c["key"] != key]
        if any(norm_key(c["label"]) == norm_key(label) for c in others):
            raise BusinessError(f"{label} already exists")
        changes["label"] = label
    for field in ("has_mark", "has_quality"):
        value = getattr(body, field)
        if value is not None and value != cat[field]:
            if await _category_in_use(db, key):
                raise BusinessError("Mark / Quality can't be changed while stock or prices use this category")
            changes[field] = value
    if changes:
        await db.categories.update_one({"key": key}, {"$set": changes})
        if "label" in changes:
            async for r in db.stock.find({"part_type": key}, {"_id": 0}):
                await db.stock.update_one({"id": r["id"]}, {"$set": {"label": part_label(
                    r.get("company", ""), r["model_name"], changes["label"], r["mark"], r["quality"])}})
            async for r in db.prices.find({"part_type": key}, {"_id": 0}):
                await db.prices.update_one({"id": r["id"]}, {"$set": {"label": part_label(
                    r.get("company", ""), r["model_name"], changes["label"], "", r["quality"])}})
            async for r in db.damaged_parts.find({"part_type": key}, {"_id": 0}):
                await db.damaged_parts.update_one({"id": r["id"]}, {"$set": {"label": part_label(
                    r.get("company", ""), r["model_name"], changes["label"], r["mark"], r["quality"])}})
    return await cat_service.get_category(db, key)


async def delete_category(db, key: str):
    cat = await cat_service.get_category(db, key)
    if await _category_in_use(db, key):
        raise BusinessError(f"{cat['label']} is used by stock or prices, so it can't be deleted")
    await db.categories.delete_one({"key": key})
    return {"deleted": True}


async def list_models(db, q: str, company: str):
    query = {}
    if q:
        query["key"] = {"$regex": re.escape(norm_key(q))}
    if company:
        query["company_key"] = norm_key(company)
    return [m async for m in db.phone_models.find(query, {"_id": 0}).sort("name", 1).collation(ANY_CAPITALS).limit(500)]


async def add_model(db, body: ModelIn):
    return await ensure_model(db, body.company, body.model)


async def list_stock(db, q: str, model: str, part_type: str, low: bool, in_stock: bool, company: str, price_for_type: str, skip: int, limit: int):
    query = {}
    if model:
        query["model_key"] = norm_key(model)
    if part_type:
        query["part_type"] = part_type
    if company:
        query["company_key"] = norm_key(company)
    if in_stock:
        query["count"] = {"$gt": 0}
    if low:
        query["$expr"] = {"$and": [{"$gt": ["$low_limit", 0]}, {"$lte": ["$count", "$low_limit"]}]}
    if q:
        words = [w for w in norm_key(q).split() if w]
        query["$and"] = [{"label": {"$regex": re.escape(w), "$options": "i"}} for w in words]
    cursor = db.stock.find(query, {"_id": 0}).sort([("company", 1), ("model_name", 1), ("part_type", 1), ("mark", 1), ("quality", 1)]).collation(ANY_CAPITALS)
    rows = [stock_service.with_avg(r) async for r in cursor.skip(skip).limit(limit)]
    if price_for_type in ("direct", "retailer") and rows:
        keys = {price_key(r["model_key"], r["part_type"], r.get("quality", "")) for r in rows}
        prices = {d["key"]: d async for d in db.prices.find({"key": {"$in": list(keys)}}, {"_id": 0})}
        for r in rows:
            doc = prices.get(price_key(r["model_key"], r["part_type"], r.get("quality", "")))
            side = (doc or {}).get(price_for_type) or {}
            r["price"] = int(side.get("part", 0)) + int(side.get("fitting", 0)) if doc else None
    return rows


async def _refuse_second_count(db, body: StockIn):
    # A part that is already in stock keeps its count: adding it again with
    # pieces would count them twice. With no pieces it just picks that part.
    if body.count and clean(body.company) and clean(body.model_name):
        _, mark, quality = await normalise_part(db, body.part_type, body.mark, body.quality)
        old = await db.stock.find_one({"key": stock_key(model_key_of(body.company, body.model_name), body.part_type, mark, quality)},
                                      {"_id": 0, "label": 1})
        if old:
            raise BusinessError(f"{old['label']} is already in stock. Add pieces with a purchase or Correct count.")


async def _save_part(db, body: StockIn, s, names=None) -> str:
    row = await find_or_create_stock(db, body.company, body.model_name, body.part_type, body.mark, body.quality, body.low_limit, s, names)
    if body.low_limit and body.low_limit != row["low_limit"]:
        await db.stock.update_one({"id": row["id"]}, {"$set": {"low_limit": body.low_limit}}, session=s)
    if body.count:
        await stock_service.change_stock(
            db, row["id"], body.count, cost=body.count * body.unit_cost, reason="opening", note="Opening stock", session=s,
        )
    return row["id"]


async def add_stock(db, body: StockIn):
    await _refuse_second_count(db, body)
    async with transaction() as s:
        stock_id = await _save_part(db, body, s)
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


async def add_parts(db, body: PartsIn):
    """Several marks of one model, with the selling price of their qualities:
    all of it is saved, or nothing. Every check comes before the first write."""
    parts, seen = [], set()
    for line in body.lines:
        cat, mark, quality = await normalise_part(db, body.part_type, line.mark, line.quality)
        key = (norm_key(mark), norm_key(quality))
        if key in seen:
            name = part_label(clean(body.company), clean(body.model_name), cat["label"], mark, quality)
            raise BusinessError(f"{name} is there twice. Put its pieces on one line.")
        seen.add(key)
        part = StockIn(company=body.company, model_name=body.model_name, part_type=body.part_type, mark=mark, quality=quality,
                       low_limit=body.low_limit, count=line.count, unit_cost=line.unit_cost)
        await _refuse_second_count(db, part)
        parts.append(part)
    async with transaction() as s:
        names = await known_names(db, s)
        ids = [await _save_part(db, part, s, names) for part in parts]
        for p in body.prices:
            await save_price(db, PriceIn(company=body.company, model_name=body.model_name, part_type=body.part_type,
                                         quality=p.quality, retailer=p.retailer, direct=p.direct), s, names)
    return [stock_service.with_avg(await stock_service.get_row(db, stock_id)) for stock_id in ids]


async def get_stock(db, stock_id: str):
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


async def update_stock(db, stock_id: str, body: StockUpdate):
    await stock_service.get_row(db, stock_id)
    await db.stock.update_one({"id": stock_id}, {"$set": {"low_limit": body.low_limit, "updated_at": now_iso()}})
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


async def edit_stock_details(db, stock_id: str, body: StockDetails):
    """Rename a part (typing mistake, wrong mark...). Old bills, repairs and
    history keep the name they were saved with. Refused when another part
    already has these details. The selling price follows the new name: if
    the new name has no price yet, the old one moves to it (or is copied when
    another part, e.g. another mark, still uses the old name). When only capital
    letters were changed it is the same name, so it is put right everywhere."""
    row = await stock_service.get_row(db, stock_id)
    async with transaction() as s:
        cat, mark, quality = await normalise_part(db, row["part_type"], body.mark, body.quality, s)
        names = await known_names(db, s)
        capitals = {}  # names that differ from this part's only in capital letters
        for field, typed in (("company", clean(body.company)), ("model_name", clean(body.model_name)), ("mark", mark), ("quality", quality)):
            if norm_key(typed) != norm_key(row.get(field)):
                continue
            if field in names:
                names[field][norm_key(typed)] = typed  # as it is on this part now, also when another spelling is older
            if typed != (row.get(field) or ""):
                capitals[field] = typed
        if model_key_of(body.company, body.model_name) != row["model_key"]:
            capitals.pop("model_name", None)  # it moves to another model, the old one keeps its name
        m = await ensure_model(db, body.company, body.model_name, s, names)
        mark, quality = as_known(names, "mark", mark), as_known(names, "quality", quality)
        key = stock_key(m["key"], row["part_type"], mark, quality)
        if await db.stock.find_one({"key": key, "id": {"$ne": stock_id}}, {"_id": 1}, session=s):
            raise BusinessError("A part with these details already exists. Correct the count on that part instead.")
        if capitals:
            await _fix_capitals(db, row, capitals, s)
            m = await db.phone_models.find_one({"id": m["id"]}, {"_id": 0}, session=s)
        old_price_key = price_key(row["model_key"], row["part_type"], row.get("quality", ""))
        new_price_key = price_key(m["key"], row["part_type"], quality)
        if old_price_key != new_price_key:
            await _move_price(db, row, stock_id, old_price_key, new_price_key, m, cat, quality, s)
        await db.stock.update_one({"id": stock_id}, {"$set": {
            "key": key, "model_id": m["id"], "company": m["company"], "company_key": m["company_key"],
            "model_name": m["model"], "model_key": m["key"], "mark": mark, "quality": quality,
            "label": part_label(m["company"], m["model"], cat["label"], mark, quality), "updated_at": now_iso(),
        }}, session=s)
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


async def _fix_capitals(db, row, names: dict, s):
    """names: {"mark": "Mercury"} for a part that has "mercury". Every part and price
    with that name gets the new spelling; a model name only within its own model."""
    cats = await cat_service.category_map(db, s)
    for field, name in names.items():
        if field == "model_name":
            same, of_model = {"model_key": row["model_key"]}, {"key": row["model_key"]}
        else:
            same = {field: {"$regex": f"^{re.escape(name)}$", "$options": "i"}}
            of_model = same if field == "company" else None
        for coll in (db.stock, db.prices):
            changes = []
            async for r in coll.find(same, {"_id": 0}, session=s):
                r[field] = name
                label = part_label(r.get("company", ""), r["model_name"], cat_service.label_of(cats, r["part_type"]), r.get("mark", ""), r.get("quality", ""))
                changes.append(UpdateOne({"id": r["id"]}, {"$set": {field: name, "label": label}}))
            if changes:
                await coll.bulk_write(changes, session=s)
        if of_model:
            async for p in db.phone_models.find(of_model, {"_id": 0}, session=s):
                p["company" if field == "company" else "model"] = name
                await db.phone_models.update_one({"id": p["id"]}, {"$set": {
                    "company": p["company"], "model": p["model"], "name": f"{p['company']} {p['model']}"}}, session=s)


async def _move_price(db, row, stock_id, old_key, new_key, m, cat, quality, s):
    """The selling price follows a renamed part, without leaving a second
    entry in the price list. Prices are per model + category + quality, so
    other marks of the old name may still need the old entry: then it is
    copied, otherwise it is renamed (or dropped when the new name already
    has its own price)."""
    old = await db.prices.find_one({"key": old_key}, {"_id": 0}, session=s)
    if not old:
        return
    still_used = False
    async for other in db.stock.find({"model_key": row["model_key"], "part_type": row["part_type"], "id": {"$ne": stock_id}},
                                     {"_id": 0, "model_key": 1, "part_type": 1, "quality": 1}, session=s):
        if price_key(other["model_key"], other["part_type"], other.get("quality", "")) == old_key:
            still_used = True
            break
    renamed = {
        "key": new_key, "model_id": m["id"], "company": m["company"], "model_name": m["model"], "model_key": m["key"],
        "quality": quality, "label": part_label(m["company"], m["model"], cat["label"], "", quality), "updated_at": now_iso(),
    }
    has_new = await db.prices.find_one({"key": new_key}, {"_id": 1}, session=s)
    if still_used:
        if not has_new:
            await db.prices.insert_one({**old, **renamed, "id": new_id()}, session=s)
    elif has_new:
        await db.prices.delete_one({"key": old_key}, session=s)
    else:
        await db.prices.update_one({"key": old_key}, {"$set": renamed}, session=s)


async def adjust_stock(db, stock_id: str, body: StockAdjust):
    """Count correction (found extra pieces, counted wrong)."""
    if body.qty == 0:
        raise BusinessError("Quantity must not be zero")
    row = await stock_service.get_row(db, stock_id)
    cost = None
    if body.qty > 0:
        # Found pieces are valued at: the cost typed in, else today's average
        # cost, else the last cost paid (the part may be at 0 stock now).
        unit = body.unit_cost or stock_service.avg_cost(row) or await last_unit_cost(db, stock_id)
        if not unit:
            raise BusinessError("Enter the cost per piece (this part has no purchase cost yet)")
        cost = body.qty * unit
    async with transaction() as s:
        await stock_service.change_stock(db, stock_id, body.qty, cost=cost, reason="correction", note=body.note or None, session=s)
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


async def last_unit_cost(db, stock_id: str) -> int:
    """Cost per piece of the last pieces that came in with a cost, or 0."""
    h = await db.stock_history.find_one({"stock_id": stock_id, "qty": {"$gt": 0}, "cost": {"$gt": 0}, "reversal": {"$ne": True}},
                                        {"_id": 0, "qty": 1, "cost": 1}, sort=[("created_at", -1)])
    return round(h["cost"] / h["qty"]) if h else 0


async def stock_history(db, stock_id: str, limit: int):
    cursor = db.stock_history.find({"stock_id": stock_id}, {"_id": 0}).sort("created_at", -1).limit(limit)
    return [h async for h in cursor]


async def stock_price_entry(db, stock_id: str):
    """The full price list entry (retailer / direct, part + fitting) for a stock item, or null."""
    row = await stock_service.get_row(db, stock_id)
    return await db.prices.find_one({"key": price_key(row["model_key"], row["part_type"], row.get("quality", ""))}, {"_id": 0})


async def stock_price(db, stock_id: str, customer_type: str):
    row = await stock_service.get_row(db, stock_id)
    return {
        "total": await price_for(db, row, customer_type),
        "part": await part_price_for(db, row, customer_type),
    }


async def list_prices(db, q: str, part_type: str):
    query = {}
    if part_type:
        query["part_type"] = part_type
    if q:
        query["model_key"] = {"$regex": re.escape(norm_key(q))}
    cursor = db.prices.find(query, {"_id": 0}).sort([("company", 1), ("model_name", 1), ("part_type", 1), ("quality", 1)]).collation(ANY_CAPITALS)
    return [p async for p in cursor.limit(2000)]


async def lookup_price(db, company: str, model_name: str, part_type: str, quality: str):
    """The price already set for this company + model + category + quality,
    or null. Used by Add part to fill the price boxes."""
    if not clean(company) or not clean(model_name) or not part_type:
        return None
    _, _, quality = await normalise_part(db, part_type, "", quality)
    return await db.prices.find_one({"key": price_key(model_key_of(company, model_name), part_type, quality)}, {"_id": 0})


async def save_price(db, body: PriceIn, session=None, names=None):
    cat, _, quality = await normalise_part(db, body.part_type, "", body.quality, session)
    names = names or await known_names(db, session)
    m = await ensure_model(db, body.company, body.model_name, session, names)
    quality = as_known(names, "quality", quality)
    key = price_key(m["key"], body.part_type, quality)
    doc = {
        "key": key, "model_id": m["id"], "company": m["company"], "model_name": m["model"], "model_key": m["key"],
        "part_type": body.part_type, "quality": quality,
        "label": part_label(m["company"], m["model"], cat["label"], "", quality),
        "retailer": body.retailer.model_dump(), "direct": body.direct.model_dump(), "updated_at": now_iso(),
    }
    return await db.prices.find_one_and_update(
        {"key": key}, {"$set": doc, "$setOnInsert": {"id": new_id()}}, upsert=True,
        projection={"_id": 0}, return_document=ReturnDocument.AFTER, session=session,
    )


async def delete_price(db, price_id: str):
    result = await db.prices.delete_one({"id": price_id})
    if not result.deleted_count:
        raise BusinessError("Price not found", 404)
    return {"deleted": True}
