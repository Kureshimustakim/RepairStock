from typing import List, Optional
import re
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.core import security
from app.db.session import db_manager
from app.models.supplier import Supplier, SupplierCreate
from app.models.user import User

router = APIRouter()


def _build_supplier_query(search: Optional[str]) -> dict:
    query = {}
    if search:
        pattern = re.escape(security.sanitize_input(search, max_length=200))
        query["$or"] = [
            {"name": {"$regex": pattern, "$options": "i"}},
            {"phone": {"$regex": pattern, "$options": "i"}},
        ]
    return query

@router.post("/", response_model=Supplier)
async def create_supplier(
    supplier_input: SupplierCreate, current_user: User = Depends(deps.get_current_user)
):
    existing = await db_manager.db.suppliers.find_one({"phone": supplier_input.phone}, {"_id": 0, "name": 1})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A supplier with this phone number already exists ({existing.get('name')})",
        )
    supplier_data = supplier_input.model_dump()
    if not supplier_data.get("id"):
        supplier_data.pop("id", None)
    supplier_obj = Supplier(**supplier_data)
    doc = supplier_obj.model_dump()
    await db_manager.db.suppliers.insert_one(doc)
    return supplier_obj

@router.get("/", response_model=List[Supplier])
async def get_suppliers(
    skip: int = 0,
    # Defaults to the same 1000-doc ceiling the unpaginated endpoint always
    # had, so existing full-list callers (purchase supplier picker, payment
    # picker, dashboard cards) that call this with no params keep getting
    # the whole list unchanged. Only the paginated Parties page passes an
    # explicit limit=50.
    limit: int = 1000,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    query = _build_supplier_query(search)
    suppliers = (
        await db_manager.db.suppliers.find(query, {"_id": 0})
        .sort([("name", 1), ("id", 1)])
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return suppliers


@router.get("/summary")
async def get_suppliers_summary(current_user: User = Depends(deps.get_current_user)):
    """Aggregate totals independent of pagination, so the Parties stat tiles
    stay accurate once the list itself only loads a page at a time."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    pipeline = [
        {"$group": {
            "_id": None,
            "total": {"$sum": 1},
            "supplied": {"$sum": "$total_supplied"},
            "outstanding": {"$sum": "$outstanding_balance"},
        }},
    ]
    result = await db_manager.db.suppliers.aggregate(pipeline).to_list(1)
    if not result:
        return {"total": 0, "supplied": 0, "outstanding": 0}
    return {"total": result[0]["total"], "supplied": result[0]["supplied"], "outstanding": result[0]["outstanding"]}

@router.get("/{supplier_id}", response_model=Supplier)
async def get_supplier(
    supplier_id: str, current_user: User = Depends(deps.get_current_user)
):
    supplier = await db_manager.db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return Supplier(**supplier)

@router.put("/{supplier_id}", response_model=Supplier)
async def update_supplier(
    supplier_id: str,
    supplier_input: SupplierCreate,
    current_user: User = Depends(deps.get_current_user),
):
    existing = await db_manager.db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Supplier not found")

    duplicate = await db_manager.db.suppliers.find_one(
        {"phone": supplier_input.phone, "id": {"$ne": supplier_id}}, {"_id": 0, "name": 1}
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A supplier with this phone number already exists ({duplicate.get('name')})",
        )

    doc = supplier_input.model_dump()
    doc.pop("id", None)
    doc["total_supplied"] = existing["total_supplied"]
    doc["outstanding_balance"] = existing["outstanding_balance"]
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()

    await db_manager.db.suppliers.update_one({"id": supplier_id}, {"$set": doc})
    updated = await db_manager.db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    return Supplier(**updated)

@router.delete("/{supplier_id}")
async def delete_supplier(
    supplier_id: str, current_user: User = Depends(deps.get_admin_user)
):
    result = await db_manager.db.suppliers.delete_one({"id": supplier_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"message": "Supplier deleted successfully"}
