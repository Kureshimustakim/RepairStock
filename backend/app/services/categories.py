"""Part categories (Display, Battery, Middle...). The owner can add, rename
and delete them in Settings. Each category says whether its parts have a
Mark (Mercury, Ticon...) and/or a Quality (AAA, OLED...).

The API and the database call a category `part_type` (its key)."""
import re

from app.core.errors import BusinessError
from app.utils.dates import now_iso
from app.utils.text import clean


DEFAULT_CATEGORIES = [
    {"key": "display", "label": "Display", "has_mark": True, "has_quality": True, "order": 1},
    {"key": "battery", "label": "Battery", "has_mark": True, "has_quality": False, "order": 2},
    {"key": "middle", "label": "Middle", "has_mark": False, "has_quality": False, "order": 3},
]


async def seed_defaults(db):
    """First start: create the default categories."""
    if await db.categories.count_documents({}) == 0:
        for cat in DEFAULT_CATEGORIES:
            await db.categories.update_one(
                {"key": cat["key"]}, {"$setOnInsert": {**cat, "created_at": now_iso()}}, upsert=True,
            )


async def list_categories(db, session=None) -> list:
    docs = [d async for d in db.categories.find({}, {"_id": 0}, session=session).sort([("order", 1), ("label", 1)])]
    if not docs:
        await seed_defaults(db)
        docs = [d async for d in db.categories.find({}, {"_id": 0}, session=session).sort([("order", 1), ("label", 1)])]
    return docs


async def category_map(db, session=None) -> dict:
    return {c["key"]: c for c in await list_categories(db, session)}


async def get_category(db, key: str, session=None) -> dict:
    cats = await category_map(db, session)
    if key not in cats:
        raise BusinessError("Unknown category")
    return cats[key]


def new_key(label: str) -> str:
    key = re.sub(r"[^a-z0-9]+", "_", clean(label).lower()).strip("_")
    if not key:
        raise BusinessError("Category name is needed")
    return key[:40]


def label_of(cats: dict, key: str) -> str:
    return cats.get(key, {}).get("label", key)
