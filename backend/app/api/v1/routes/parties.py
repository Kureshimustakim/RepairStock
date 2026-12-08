"""Retailers and suppliers, each with a ledger and a running balance."""
import re

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api import deps
from app.db.session import db_manager, transaction
from app.services import ledger
from app.core.errors import BusinessError
from app.utils.dates import now_iso
from app.utils.ids import new_id
from app.utils.money import paise_to_rupees
from app.utils.text import clean, norm_key


class PartyIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)  # shop name for a retailer
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)
    opening_balance: int = 0  # paise; retailer owes us / we owe supplier


class PartyUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)


class OpeningFix(BaseModel):
    opening_balance: int  # paise, the correct opening balance


class ActiveIn(BaseModel):
    active: bool


async def create_party(db, party_type: str, body: PartyIn, session=None) -> dict:
    coll = ledger.party_collection(db, party_type)
    name = clean(body.name)
    if await coll.find_one({"name_key": norm_key(name)}, {"_id": 1}, session=session):
        raise BusinessError(f"A {party_type} named {name} already exists")
    doc = {
        "id": new_id(), "name": name, "name_key": norm_key(name), "mobile": clean(body.mobile),
        "address": clean(body.address), "balance": 0, "opening_balance": body.opening_balance,
        "created_at": now_iso(),
    }
    await coll.insert_one(dict(doc), session=session)
    if body.opening_balance:
        await ledger.add_line(db, party_type, doc["id"], body.opening_balance, kind="opening", note="Opening balance", session=session)
        doc["balance"] = body.opening_balance
    return doc


def make_router(party_type: str) -> APIRouter:
    router = APIRouter(dependencies=[Depends(deps.get_owner)])

    @router.get("")
    async def list_parties(q: str = "", with_balance: bool = False, inactive: bool = False):
        """Active parties; inactive=true lists only the inactive ones."""
        query = {"active": False} if inactive else {"active": {"$ne": False}}
        if q:
            query["$or"] = [
                {"name_key": {"$regex": re.escape(norm_key(q))}},
                {"mobile": {"$regex": re.escape(clean(q))}},
            ]
        if with_balance:
            query["balance"] = {"$ne": 0}
        coll = ledger.party_collection(db_manager.db, party_type)
        return [p async for p in coll.find(query, {"_id": 0, "name_key": 0}).sort("name_key", 1).limit(1000)]

    @router.post("")
    async def add_party(body: PartyIn):
        async with transaction() as s:
            doc = await create_party(db_manager.db, party_type, body, s)
        doc.pop("name_key", None)
        return doc

    @router.get("/{party_id}")
    async def get_party(party_id: str):
        party = await ledger.get_party(db_manager.db, party_type, party_id)
        party.pop("name_key", None)
        return party

    @router.put("/{party_id}")
    async def update_party(party_id: str, body: PartyUpdate):
        db = db_manager.db
        await ledger.get_party(db, party_type, party_id)
        name = clean(body.name)
        coll = ledger.party_collection(db, party_type)
        clash = await coll.find_one({"name_key": norm_key(name), "id": {"$ne": party_id}}, {"_id": 1})
        if clash:
            raise BusinessError(f"A {party_type} named {name} already exists")
        await coll.update_one(
            {"id": party_id},
            {"$set": {"name": name, "name_key": norm_key(name), "mobile": clean(body.mobile), "address": clean(body.address)}},
        )
        return await get_party(party_id)

    @router.put("/{party_id}/opening")
    async def fix_opening(party_id: str, body: OpeningFix):
        """Correct a wrong opening balance. The old line stays; a correction
        line for the difference is added, so the history shows both."""
        db = db_manager.db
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
        return await get_party(party_id)

    @router.put("/{party_id}/active")
    async def set_active(party_id: str, body: ActiveIn):
        """Inactive parties are hidden from lists and pickers; the ledger stays."""
        db = db_manager.db
        party = await ledger.get_party(db, party_type, party_id)
        if not body.active and party.get("balance", 0) != 0:
            raise BusinessError("Settle the balance to zero before making it inactive")
        await ledger.party_collection(db, party_type).update_one({"id": party_id}, {"$set": {"active": body.active}})
        return await get_party(party_id)

    @router.get("/{party_id}/ledger")
    async def party_ledger(party_id: str, skip: int = Query(0, ge=0), limit: int = Query(300, ge=1, le=2000)):
        db = db_manager.db
        party = await ledger.get_party(db, party_type, party_id)
        party.pop("name_key", None)
        cursor = db.ledger_lines.find({"party_id": party_id}, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit)
        return {"party": party, "lines": [line async for line in cursor]}

    return router


retailers_router = make_router("retailer")
suppliers_router = make_router("supplier")
