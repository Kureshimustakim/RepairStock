from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from app.api import deps
from app.db.session import db_manager
from app.models.sales import Sale, SaleCreate, SaleItem
from app.models.user import User
from app.services.sms import send_sale_thank_you_message

router = APIRouter()


@router.post("/", response_model=Sale)
async def create_sale(
    sale_input: SaleCreate, current_user: User = Depends(deps.get_current_user)
):
    sale_dict = sale_input.model_dump()
    sale_dict["created_by"] = current_user.username
    sale_obj = Sale(**sale_dict)
    doc = sale_obj.model_dump()

    # Update product stock
    for item in sale_input.items:
        await db_manager.db.products.update_one(
            {"id": item.product_id}, {"$inc": {"current_stock": -item.quantity}}
        )

    # Update customer balance
    if sale_input.customer_id:
        await db_manager.db.customers.update_one(
            {"id": sale_input.customer_id},
            {
                "$inc": {
                    "total_purchases": sale_input.total,
                    "outstanding_balance": sale_input.due_amount,
                }
            },
        )

    await db_manager.db.sales.insert_one(doc)

    if sale_input.customer_id:
        try:
            customer = await db_manager.db.customers.find_one(
                {"id": sale_input.customer_id}, {"_id": 0, "phone": 1, "name": 1}
            )
            if customer and customer.get("phone"):
                send_sale_thank_you_message(
                    customer["phone"],
                    customer.get("name") or sale_input.customer_name,
                    sale_input.total,
                )
        except Exception:
            pass

    return sale_obj


@router.get("/", response_model=List[Sale])
async def get_sales(current_user: User = Depends(deps.get_current_user)):
    sales = (
        await db_manager.db.sales.find({}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(1000)
    )
    return sales


@router.get("/{sale_id}", response_model=Sale)
async def get_sale(sale_id: str, current_user: User = Depends(deps.get_current_user)):
    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return Sale(**sale)


class SalePaymentUpdate(BaseModel):
    paid_amount: float
    payment_method: str
    notes: Optional[str] = None


@router.put("/{sale_id}", response_model=Sale)
async def update_sale_payment(
    sale_id: str,
    update: SalePaymentUpdate,
    current_user: User = Depends(deps.get_current_user),
):
    """Update payment details for a sale (paid amount, method, notes)."""
    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    new_due = max(0.0, sale["total"] - update.paid_amount)
    update_doc = {
        "paid_amount": update.paid_amount,
        "due_amount": new_due,
        "payment_method": update.payment_method,
    }
    if update.notes is not None:
        update_doc["notes"] = update.notes

    # Adjust customer outstanding balance if customer is linked
    if sale.get("customer_id"):
        old_due = sale.get("due_amount", 0.0)
        balance_change = old_due - new_due  # positive → customer paid more → reduce balance
        if balance_change != 0:
            await db_manager.db.customers.update_one(
                {"id": sale["customer_id"]},
                {"$inc": {"outstanding_balance": -balance_change}},
            )

    await db_manager.db.sales.update_one({"id": sale_id}, {"$set": update_doc})
    updated = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    return Sale(**updated)
