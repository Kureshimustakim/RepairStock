from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.payment import Payment, PaymentCreate
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=Payment)
async def create_payment(
    payment_input: PaymentCreate, current_user: User = Depends(deps.get_current_user)
):
    payment_dict = payment_input.model_dump()
    payment_dict["created_by"] = current_user.username
    payment_obj = Payment(**payment_dict)
    doc = payment_obj.model_dump()

    # Update entity balance
    if payment_input.entity_type == "customer":
        await db_manager.db.customers.update_one(
            {"id": payment_input.entity_id},
            {"$inc": {"outstanding_balance": -payment_input.amount}},
        )
    elif payment_input.entity_type == "supplier":
        await db_manager.db.suppliers.update_one(
            {"id": payment_input.entity_id},
            {"$inc": {"outstanding_balance": -payment_input.amount}},
        )

    await db_manager.db.payments.insert_one(doc)
    return payment_obj

@router.get("/", response_model=List[Payment])
async def get_payments(current_user: User = Depends(deps.get_current_user)):
    payments = (
        await db_manager.db.payments.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    )
    return payments


@router.delete("/{payment_id}")
async def delete_payment(
    payment_id: str,
    current_user: User = Depends(deps.get_current_user),
):
    """Delete a payment and reverse the balance adjustment on the entity."""
    payment = await db_manager.db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    # Reverse balance
    if payment["entity_type"] == "customer":
        await db_manager.db.customers.update_one(
            {"id": payment["entity_id"]},
            {"$inc": {"outstanding_balance": payment["amount"]}},
        )
    elif payment["entity_type"] == "supplier":
        await db_manager.db.suppliers.update_one(
            {"id": payment["entity_id"]},
            {"$inc": {"outstanding_balance": payment["amount"]}},
        )

    await db_manager.db.payments.delete_one({"id": payment_id})
    return {"message": "Payment deleted successfully"}
