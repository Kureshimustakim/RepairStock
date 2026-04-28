from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.customer import Customer, CustomerCreate
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=Customer)
async def create_customer(
    customer_input: CustomerCreate, current_user: User = Depends(deps.get_current_user)
):
    customer_obj = Customer(**customer_input.model_dump())
    doc = customer_obj.model_dump()
    await db_manager.db.customers.insert_one(doc)
    return customer_obj

@router.get("/", response_model=List[Customer])
async def get_customers(current_user: User = Depends(deps.get_current_user)):
    customers = await db_manager.db.customers.find({}, {"_id": 0}).to_list(1000)
    return customers

@router.get("/{customer_id}", response_model=Customer)
async def get_customer(
    customer_id: str, current_user: User = Depends(deps.get_current_user)
):
    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return Customer(**customer)

@router.put("/{customer_id}", response_model=Customer)
async def update_customer(
    customer_id: str,
    customer_input: CustomerCreate,
    current_user: User = Depends(deps.get_current_user),
):
    existing = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Customer not found")

    doc = customer_input.model_dump()
    doc["total_purchases"] = existing["total_purchases"]
    doc["outstanding_balance"] = existing["outstanding_balance"]

    await db_manager.db.customers.update_one({"id": customer_id}, {"$set": doc})
    updated = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    return Customer(**updated)

@router.delete("/{customer_id}")
async def delete_customer(
    customer_id: str, current_user: User = Depends(deps.get_admin_user)
):
    result = await db_manager.db.customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer deleted successfully"}
