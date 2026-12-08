"""Running numbers: repair tokens and bill numbers."""
from pymongo import ReturnDocument


async def next_number(db, name: str, session=None) -> int:
    """Next number of a counter. Atomic, so two saves at the same moment never
    get the same number."""
    doc = await db.counters.find_one_and_update(
        {"_id": name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
        session=session,
    )
    return doc["seq"]
