"""Phone models, stock rows and the price list.

Stock structure: Display = model > mark > quality, Battery = model > mark,
other parts = model only. Price = model + part type + quality (not mark),
with separate Retailer and Direct prices, each part price + fitting.
"""
import re
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from app.api import deps
from app.db.session import db_manager, transaction
from app.services import stock as stock_service
from app.services.common import (
    EXPENSE_CATEGORIES, PART_TYPE_MAP, PART_TYPES, BusinessError, clean, new_id, norm_key, now_iso, part_label,
)

router = APIRouter(dependencies=[Depends(deps.get_owner)])


# ---------- helpers used by other modules too ----------

def normalise_part(part_type: str, mark: str = "", quality: str = ""):
    spec = PART_TYPE_MAP.get(part_type)
    if not spec:
        raise BusinessError("Unknown part type")
    mark = clean(mark) if spec["has_mark"] else ""
    quality = clean(quality) if spec["has_quality"] else ""
    return mark, quality


async def ensure_model(db, name: str, session=None) -> dict:
    name = clean(name)
    if not name:
        raise BusinessError("Phone model is needed")
    return await db.phone_models.find_one_and_update(
        {"key": norm_key(name)},
        {"$setOnInsert": {"id": new_id(), "name": name, "key": norm_key(name), "created_at": now_iso()}},
        upsert=True,
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
        session=session,
    )


def stock_key(model_key, part_type, mark, quality):
    return "|".join([model_key, part_type, norm_key(mark), norm_key(quality)])


def price_key(model_key, part_type, quality):
    return "|".join([model_key, part_type, norm_key(quality)])


async def find_or_create_stock(db, model_name, part_type, mark="", quality="", low_limit=0, session=None) -> dict:
    mark, quality = normalise_part(part_type, mark, quality)
    model = await ensure_model(db, model_name, session)
    key = stock_key(model["key"], part_type, mark, quality)
    return await db.stock.find_one_and_update(
        {"key": key},
        {"$setOnInsert": {
            "id": new_id(), "key": key, "model_id": model["id"], "model_name": model["name"],
            "model_key": model["key"], "part_type": part_type, "mark": mark, "quality": quality,
            "label": part_label(model["name"], part_type, mark, quality),
            "count": 0, "total_cost": 0, "low_limit": max(0, int(low_limit or 0)), "created_at": now_iso(),
        }},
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


# ---------- meta ----------

@router.get("/meta")
async def meta():
    db = db_manager.db
    marks = sorted(m for m in await db.stock.distinct("mark") if m)
    qualities = sorted(q for q in await db.stock.distinct("quality") if q)
    return {
        "part_types": PART_TYPES,
        "expense_categories": EXPENSE_CATEGORIES,
        "marks": marks,
        "qualities": qualities or ["AAA", "OLED", "AMOLED", "Universal", "OG"],
    }


# ---------- phone models ----------

class ModelIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)


@router.get("/models")
async def list_models(q: str = ""):
    query = {"key": {"$regex": re.escape(norm_key(q))}} if q else {}
    return [m async for m in db_manager.db.phone_models.find(query, {"_id": 0}).sort("name", 1).limit(500)]


@router.post("/models")
async def add_model(body: ModelIn):
    return await ensure_model(db_manager.db, body.name)


# ---------- stock ----------

class StockIn(BaseModel):
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    mark: str = ""
    quality: str = ""
    low_limit: int = Field(default=0, ge=0)
    count: int = Field(default=0, ge=0)
    unit_cost: int = Field(default=0, ge=0)  # paise per piece, for the opening count


class StockUpdate(BaseModel):
    low_limit: int = Field(ge=0)


class StockAdjust(BaseModel):
    qty: int  # + adds, - removes (count correction)
    unit_cost: int = Field(default=0, ge=0)
    note: str = Field(default="", max_length=200)


@router.get("/stock")
async def list_stock(
    q: str = "",
    model: str = "",
    part_type: str = "",
    low: bool = False,
    in_stock: bool = False,
    price_for_type: str = Query("", alias="price_for"),  # direct or retailer: add each row's price
    skip: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=2000),
):
    query = {}
    if model:
        query["model_key"] = norm_key(model)
    if part_type:
        query["part_type"] = part_type
    if in_stock:
        query["count"] = {"$gt": 0}
    if low:
        query["$expr"] = {"$and": [{"$gt": ["$low_limit", 0]}, {"$lte": ["$count", "$low_limit"]}]}
    if q:
        words = [w for w in norm_key(q).split() if w]
        query["$and"] = [{"label": {"$regex": re.escape(w), "$options": "i"}} for w in words]
    cursor = db_manager.db.stock.find(query, {"_id": 0}).sort([("model_name", 1), ("part_type", 1), ("mark", 1), ("quality", 1)])
    rows = [stock_service.with_avg(r) async for r in cursor.skip(skip).limit(limit)]
    if price_for_type in ("direct", "retailer") and rows:
        keys = {price_key(r["model_key"], r["part_type"], r.get("quality", "")) for r in rows}
        prices = {d["key"]: d async for d in db_manager.db.prices.find({"key": {"$in": list(keys)}}, {"_id": 0})}
        for r in rows:
            doc = prices.get(price_key(r["model_key"], r["part_type"], r.get("quality", "")))
            side = (doc or {}).get(price_for_type) or {}
            r["price"] = int(side.get("part", 0)) + int(side.get("fitting", 0)) if doc else None
    return rows


@router.post("/stock")
async def add_stock(body: StockIn):
    db = db_manager.db
    async with transaction() as s:
        row = await find_or_create_stock(db, body.model_name, body.part_type, body.mark, body.quality, body.low_limit, s)
        if body.low_limit and body.low_limit != row["low_limit"]:
            await db.stock.update_one({"id": row["id"]}, {"$set": {"low_limit": body.low_limit}}, session=s)
        if body.count:
            await stock_service.change_stock(
                db, row["id"], body.count, cost=body.count * body.unit_cost, reason="opening", note="Opening stock", session=s,
            )
    return stock_service.with_avg(await stock_service.get_row(db, row["id"]))


@router.get("/stock/{stock_id}")
async def get_stock(stock_id: str):
    return stock_service.with_avg(await stock_service.get_row(db_manager.db, stock_id))


@router.put("/stock/{stock_id}")
async def update_stock(stock_id: str, body: StockUpdate):
    db = db_manager.db
    await stock_service.get_row(db, stock_id)
    await db.stock.update_one({"id": stock_id}, {"$set": {"low_limit": body.low_limit, "updated_at": now_iso()}})
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


@router.post("/stock/{stock_id}/adjust")
async def adjust_stock(stock_id: str, body: StockAdjust):
    """Count correction (found extra pieces, counted wrong)."""
    db = db_manager.db
    if body.qty == 0:
        raise BusinessError("Quantity must not be zero")
    row = await stock_service.get_row(db, stock_id)
    cost = body.qty * (body.unit_cost or stock_service.avg_cost(row)) if body.qty > 0 else None
    async with transaction() as s:
        await stock_service.change_stock(db, stock_id, body.qty, cost=cost, reason="correction", note=body.note or None, session=s)
    return stock_service.with_avg(await stock_service.get_row(db, stock_id))


@router.get("/stock/{stock_id}/history")
async def stock_history(stock_id: str, limit: int = Query(200, ge=1, le=1000)):
    cursor = db_manager.db.stock_history.find({"stock_id": stock_id}, {"_id": 0}).sort("created_at", -1).limit(limit)
    return [h async for h in cursor]


@router.get("/stock/{stock_id}/price")
async def stock_price(stock_id: str, customer_type: str = "retailer"):
    row = await stock_service.get_row(db_manager.db, stock_id)
    return {
        "total": await price_for(db_manager.db, row, customer_type),
        "part": await part_price_for(db_manager.db, row, customer_type),
    }


# ---------- prices ----------

class PriceSide(BaseModel):
    part: int = Field(default=0, ge=0)
    fitting: int = Field(default=0, ge=0)


class PriceIn(BaseModel):
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    quality: str = ""
    retailer: PriceSide = PriceSide()
    direct: PriceSide = PriceSide()


@router.get("/prices")
async def list_prices(q: str = "", part_type: str = ""):
    query = {}
    if part_type:
        query["part_type"] = part_type
    if q:
        query["model_key"] = {"$regex": re.escape(norm_key(q))}
    cursor = db_manager.db.prices.find(query, {"_id": 0}).sort([("model_name", 1), ("part_type", 1), ("quality", 1)])
    return [p async for p in cursor.limit(2000)]


@router.put("/prices")
async def save_price(body: PriceIn):
    db = db_manager.db
    _, quality = normalise_part(body.part_type, "", body.quality)
    model = await ensure_model(db, body.model_name)
    key = price_key(model["key"], body.part_type, quality)
    doc = {
        "key": key, "model_id": model["id"], "model_name": model["name"], "model_key": model["key"],
        "part_type": body.part_type, "quality": quality,
        "label": part_label(model["name"], body.part_type, "", quality),
        "retailer": body.retailer.model_dump(), "direct": body.direct.model_dump(), "updated_at": now_iso(),
    }
    return await db.prices.find_one_and_update(
        {"key": key}, {"$set": doc, "$setOnInsert": {"id": new_id()}}, upsert=True,
        projection={"_id": 0}, return_document=ReturnDocument.AFTER,
    )


@router.delete("/prices/{price_id}")
async def delete_price(price_id: str):
    result = await db_manager.db.prices.delete_one({"id": price_id})
    if not result.deleted_count:
        raise BusinessError("Price not found", 404)
    return {"deleted": True}
