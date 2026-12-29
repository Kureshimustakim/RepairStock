"""HTTP routes for retailers and suppliers (same routes, two prefixes).
The rules live in app/services/parties.py."""
from fastapi import APIRouter, Depends

from app.api import deps
from app.db.session import db_manager
from app.schemas.parties import ActiveIn, OpeningFix, PartyIn, PartyUpdate
from app.services import parties as service


def make_router(party_type: str) -> APIRouter:
    router = APIRouter(dependencies=[Depends(deps.get_owner)])

    @router.get("")
    async def list_parties(q: str = "", with_balance: bool = False, inactive: bool = False, last_entry: bool = False):
        return await service.list_parties(db_manager.db, party_type, q, with_balance, inactive, last_entry)

    @router.post("")
    async def add_party(body: PartyIn):
        return await service.add_party(db_manager.db, party_type, body)

    @router.get("/{party_id}")
    async def get_party(party_id: str):
        return await service.get_party(db_manager.db, party_type, party_id)

    @router.put("/{party_id}")
    async def update_party(party_id: str, body: PartyUpdate):
        return await service.update_party(db_manager.db, party_type, party_id, body)

    @router.put("/{party_id}/opening")
    async def fix_opening(party_id: str, body: OpeningFix):
        return await service.fix_opening(db_manager.db, party_type, party_id, body)

    @router.put("/{party_id}/active")
    async def set_active(party_id: str, body: ActiveIn):
        return await service.set_active(db_manager.db, party_type, party_id, body)

    @router.get("/{party_id}/ledger")
    async def party_ledger(party_id: str, page: deps.Page = Depends(deps.paging(300, 2000))):
        return await service.party_ledger(db_manager.db, party_type, party_id, page.skip, page.limit)

    return router


retailers_router = make_router("retailer")
suppliers_router = make_router("supplier")
