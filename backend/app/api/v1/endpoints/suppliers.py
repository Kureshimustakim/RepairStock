from typing import List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.supplier import Supplier, SupplierCreate
from app.models.user import User

router = APIRouter()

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
async def get_suppliers(current_user: User = Depends(deps.get_current_user)):
    suppliers = await db_manager.db.suppliers.find({}, {"_id": 0}).to_list(1000)
    return suppliers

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
