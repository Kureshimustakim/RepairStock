from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.purchases import Purchase, PurchaseCreate
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=Purchase)
async def create_purchase(
    purchase_input: PurchaseCreate, current_user: User = Depends(deps.get_current_user)
):
    purchase_dict = purchase_input.model_dump()
    purchase_dict["created_by"] = current_user.username
    purchase_obj = Purchase(**purchase_dict)
    doc = purchase_obj.model_dump()

    # Update product stock
    for item in purchase_input.items:
        await db_manager.db.products.update_one(
            {"id": item.product_id}, {"$inc": {"current_stock": item.quantity}}
        )

    # Update supplier balance
    await db_manager.db.suppliers.update_one(
        {"id": purchase_input.supplier_id},
        {
            "$inc": {
                "total_supplied": purchase_input.total,
                "outstanding_balance": purchase_input.due_amount,
            }
        },
    )

    await db_manager.db.purchases.insert_one(doc)
    return purchase_obj

@router.get("/", response_model=List[Purchase])
async def get_purchases(current_user: User = Depends(deps.get_current_user)):
    purchases = (
        await db_manager.db.purchases.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    )
    return purchases

@router.get("/{purchase_id}", response_model=Purchase)
async def get_purchase(
    purchase_id: str, current_user: User = Depends(deps.get_current_user)
):
    purchase = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return Purchase(**purchase)
