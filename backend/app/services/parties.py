"""Retailers and suppliers, each with a ledger and a running balance."""
import re

from pymongo.errors import DuplicateKeyError

from app.core.errors import BusinessError
from app.db.session import transaction
from app.schemas.parties import ActiveIn, OpeningFix, PartyIn, PartyUpdate
from app.services import ledger
from app.utils.dates import now_iso
from app.utils.ids import new_id
from app.utils.money import paise_to_rupees
from app.utils.text import clean, norm_key


def new_party(body: PartyIn) -> dict:
    """A new retailer or supplier, as it is stored. The opening balance is not in `balance` yet."""
    name = clean(body.name)
    return {
        "id": new_id(), "name": name, "name_key": norm_key(name), "owner_name": clean(body.owner_name), "mobile": clean(body.mobile),
        "address": clean(body.address), "balance": 0, "opening_balance": body.opening_balance,
        "created_at": now_iso(),
    }


async def create_party(db, party_type: str, body: PartyIn, session=None) -> dict:
    coll = ledger.party_collection(db, party_type)
    doc = new_party(body)
    name = doc["name"]
    if await coll.find_one({"name_key": doc["name_key"]}, {"_id": 1}, session=session):
        raise BusinessError(f"A {party_type} named {name} already exists")
    try:
        await coll.insert_one(dict(doc), session=session)
    except DuplicateKeyError:  # the same name saved a moment ago
        raise BusinessError(f"A {party_type} named {name} already exists")
    if body.opening_balance:
        await ledger.add_line(db, party_type, doc["id"], body.opening_balance, kind="opening", note="Opening balance", session=session)
        doc["balance"] = body.opening_balance
    return doc


async def list_parties(db, party_type: str, q: str, with_balance: bool, inactive: bool, last_entry: bool = False):
    """Active parties; inactive=true lists only the inactive ones.
    last_entry=true adds last_at: when the newest ledger entry was made
    (or when the party was added, if it has none), to sort by most recent."""
    query = {"active": False} if inactive else {"active": {"$ne": False}}
    if q:
        query["$or"] = [
            {"name_key": {"$regex": re.escape(norm_key(q))}},
            {"mobile": {"$regex": re.escape(clean(q))}},
            {"owner_name": {"$regex": re.escape(clean(q)), "$options": "i"}},
        ]
    if with_balance:
        query["balance"] = {"$ne": 0}
    coll = ledger.party_collection(db, party_type)
    parties = [p async for p in coll.find(query, {"_id": 0, "name_key": 0}).sort("name_key", 1).limit(1000)]
    if last_entry and parties:
        last = {row["_id"]: row["last_at"] async for row in db.ledger_lines.aggregate([
            {"$match": {"party_id": {"$in": [p["id"] for p in parties]}}},
            {"$group": {"_id": "$party_id", "last_at": {"$max": "$created_at"}}},
        ])}
        for p in parties:
            p["last_at"] = last.get(p["id"]) or p.get("created_at") or ""
    return parties


async def add_party(db, party_type: str, body: PartyIn):
    async with transaction() as s:
        doc = await create_party(db, party_type, body, s)
    doc.pop("name_key", None)
    return doc


async def get_party(db, party_type: str, party_id: str):
    party = await ledger.get_party(db, party_type, party_id)
    party.pop("name_key", None)
    return party


async def update_party(db, party_type: str, party_id: str, body: PartyUpdate):
    await ledger.get_party(db, party_type, party_id)
    name = clean(body.name)
    coll = ledger.party_collection(db, party_type)
    clash = await coll.find_one({"name_key": norm_key(name), "id": {"$ne": party_id}}, {"_id": 1})
    if clash:
        raise BusinessError(f"A {party_type} named {name} already exists")
    try:
        await coll.update_one(
            {"id": party_id},
            {"$set": {"name": name, "name_key": norm_key(name), "owner_name": clean(body.owner_name),
                      "mobile": clean(body.mobile), "address": clean(body.address)}},
        )
    except DuplicateKeyError:
        raise BusinessError(f"A {party_type} named {name} already exists")
    return await get_party(db, party_type, party_id)


async def fix_opening(db, party_type: str, party_id: str, body: OpeningFix):
    """Correct a wrong opening balance. The old line stays; a correction
    line for the difference is added, so the history shows both."""
    party = await ledger.get_party(db, party_type, party_id)
    old = party.get("opening_balance", 0)
    diff = body.opening_balance - old
    if diff:
        async with transaction() as s:
            await ledger.add_line(
                db, party_type, party_id, diff, kind="opening_fix",
                note=f"Opening balance corrected: ₹{paise_to_rupees(old)} → ₹{paise_to_rupees(body.opening_balance)}",
                session=s,
            )
            await ledger.party_collection(db, party_type).update_one(
                {"id": party_id}, {"$set": {"opening_balance": body.opening_balance}}, session=s,
            )
    return await get_party(db, party_type, party_id)


async def set_active(db, party_type: str, party_id: str, body: ActiveIn):
    """Inactive parties are hidden from lists and pickers; the ledger stays."""
    party = await ledger.get_party(db, party_type, party_id)
    if not body.active and party.get("balance", 0) != 0:
        raise BusinessError("Settle the balance to zero before making it inactive")
    await ledger.party_collection(db, party_type).update_one({"id": party_id}, {"$set": {"active": body.active}})
    return await get_party(db, party_type, party_id)


async def party_ledger(db, party_type: str, party_id: str, skip: int, limit: int):
    party = await ledger.get_party(db, party_type, party_id)
    party.pop("name_key", None)
    cursor = db.ledger_lines.find({"party_id": party_id}, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
    out = {"party": party, "lines": [line async for line in cursor]}
    if skip == 0:
        out["summary"] = await ledger_summary(db, party_id)
    return out


async def ledger_summary(db, party_id: str) -> dict:
    """Bills, repairs and payments on the whole account (not cancelled), for
    the count buttons above the ledger, however many lines are loaded."""
    live = {"party_id": party_id, "reversal": {"$ne": True}, "reversed": {"$ne": True}}
    out = {}
    async for row in db.ledger_lines.aggregate([
        {"$match": live}, {"$group": {"_id": "$kind", "count": {"$sum": 1}, "amount": {"$sum": "$amount"}}},
    ]):
        out[row["_id"]] = {"count": row["count"], "amount": row["amount"]}
    last = await db.ledger_lines.find_one({**live, "kind": "payment"}, {"_id": 0, "date": 1, "amount": 1}, sort=[("created_at", -1)])
    return {"kinds": out, "last_payment": last}
