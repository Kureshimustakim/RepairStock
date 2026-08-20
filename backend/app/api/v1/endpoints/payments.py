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
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    payment_dict = payment_input.model_dump()
    if not payment_dict.get("id"):
        payment_dict.pop("id", None)
    payment_dict["created_by"] = current_user.username
    payment_obj = Payment(**payment_dict)
    doc = payment_obj.model_dump()

    balance_applied = False
    try:
        # Validate payment doesn't exceed outstanding balance
        if payment_input.entity_type == "customer":
            entity = await db_manager.db.customers.find_one(
                {"id": payment_input.entity_id}, {"_id": 0, "outstanding_balance": 1}
            )
            if not entity:
                raise HTTPException(status_code=404, detail="Customer not found")

            # Use the higher of stored balance vs actual unpaid sales + unpaid
            # delivered repairs (handles data inconsistency from before this
            # or the earlier FIFO fix was deployed). A repair's due amount is
            # its finalized cost minus any advance already collected at intake.
            stored_balance = entity.get("outstanding_balance", 0)
            unpaid_sales = await db_manager.db.sales.find(
                {"customer_id": payment_input.entity_id, "due_amount": {"$gt": 0}},
                {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1, "created_at": 1}
            ).sort("created_at", 1).to_list(1000)
            unpaid_repairs = await db_manager.db.repair_jobs.find(
                {"customer_id": payment_input.entity_id, "status": "Delivered", "payment_status": "Unpaid"},
                {"_id": 0, "job_id": 1, "actual_cost": 1, "cost_estimate": 1, "advance": 1, "created_at": 1}
            ).sort("created_at", 1).to_list(1000)

            def _repair_due(r):
                cost = r.get("actual_cost") or r.get("cost_estimate", 0)
                return max(0, cost - r.get("advance", 0))

            actual_due = sum(s.get("due_amount", 0) for s in unpaid_sales) + sum(
                _repair_due(r) for r in unpaid_repairs
            )
            effective_balance = max(stored_balance, actual_due)

            if payment_input.amount > effective_balance:
                raise HTTPException(
                    status_code=400,
                    detail=f"Payment amount (₹{payment_input.amount:.2f}) exceeds outstanding balance (₹{effective_balance:.2f})"
                )

            # Sync customer balance to actual due if inconsistent
            if stored_balance != actual_due:
                await db_manager.db.customers.update_one(
                    {"id": payment_input.entity_id},
                    {"$set": {"outstanding_balance": actual_due}}
                )

            result = await db_manager.db.customers.update_one(
                {"id": payment_input.entity_id},
                {"$inc": {"outstanding_balance": -payment_input.amount}},
            )
            balance_applied = True

            # Update related sales records (FIFO — oldest unpaid first)
            remaining = payment_input.amount
            for sale in unpaid_sales:
                if remaining <= 0:
                    break
                take = min(remaining, sale.get("due_amount", 0))
                new_paid = sale.get("paid_amount", 0) + take
                new_due = sale.get("due_amount", 0) - take
                await db_manager.db.sales.update_one(
                    {"id": sale["id"]},
                    {"$set": {"paid_amount": new_paid, "due_amount": new_due}}
                )
                remaining -= take

            # Then mark off unpaid repairs (oldest first) that this payment
            # fully covers -- repairs flip Paid/Unpaid as a whole (no partial
            # due tracking beyond the advance), so one only flips to Paid
            # once "remaining" covers its full due amount; a partially-covered
            # repair is left Unpaid even though its balance contribution has
            # already been reduced above.
            for repair in unpaid_repairs:
                if remaining <= 0:
                    break
                due = _repair_due(repair)
                if due > 0 and remaining >= due:
                    await db_manager.db.repair_jobs.update_one(
                        {"job_id": repair["job_id"]},
                        {"$set": {"payment_status": "Paid"}}
                    )
                    remaining -= due

        elif payment_input.entity_type == "supplier":
            entity = await db_manager.db.suppliers.find_one(
                {"id": payment_input.entity_id}, {"_id": 0, "outstanding_balance": 1}
            )
            if not entity:
                raise HTTPException(status_code=404, detail="Supplier not found")

            # Use the higher of stored balance vs actual unpaid purchases
            # (handles data inconsistency from before FIFO fix was deployed)
            stored_balance = entity.get("outstanding_balance", 0)
            unpaid_purchases = await db_manager.db.purchases.find(
                {"supplier_id": payment_input.entity_id, "due_amount": {"$gt": 0}},
                {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1, "created_at": 1}
            ).sort("created_at", 1).to_list(1000)
            actual_due = sum(p.get("due_amount", 0) for p in unpaid_purchases)
            effective_balance = max(stored_balance, actual_due)

            if payment_input.amount > effective_balance:
                raise HTTPException(
                    status_code=400,
                    detail=f"Payment amount (₹{payment_input.amount:.2f}) exceeds outstanding balance (₹{effective_balance:.2f})"
                )

            # Sync supplier balance to actual due if inconsistent
            if stored_balance != actual_due:
                await db_manager.db.suppliers.update_one(
                    {"id": payment_input.entity_id},
                    {"$set": {"outstanding_balance": actual_due}}
                )

            result = await db_manager.db.suppliers.update_one(
                {"id": payment_input.entity_id},
                {"$inc": {"outstanding_balance": -payment_input.amount}},
            )
            balance_applied = True

            # Update related purchase records (FIFO — oldest unpaid first)
            remaining = payment_input.amount
            for purchase in unpaid_purchases:
                if remaining <= 0:
                    break
                take = min(remaining, purchase.get("due_amount", 0))
                new_paid = purchase.get("paid_amount", 0) + take
                new_due = purchase.get("due_amount", 0) - take
                await db_manager.db.purchases.update_one(
                    {"id": purchase["id"]},
                    {"$set": {"paid_amount": new_paid, "due_amount": new_due}}
                )
                remaining -= take

        elif payment_input.entity_type == "expense":
            # A general business expense (rent, electricity, ...) has no
            # customer/supplier balance to touch -- entity_id/entity_name
            # carry a category slug/label instead (e.g. "rent"/"Rent"), same
            # shape as a customer/supplier payment so it still shows in
            # Payment History.
            pass

        else:
            raise HTTPException(status_code=400, detail="Invalid entity type")

        await db_manager.db.payments.insert_one(doc)
    except HTTPException:
        if balance_applied:
            if payment_input.entity_type == "customer":
                await db_manager.db.customers.update_one(
                    {"id": payment_input.entity_id},
                    {"$inc": {"outstanding_balance": payment_input.amount}},
                )
            elif payment_input.entity_type == "supplier":
                await db_manager.db.suppliers.update_one(
                    {"id": payment_input.entity_id},
                    {"$inc": {"outstanding_balance": payment_input.amount}},
                )
        raise
    except Exception as e:
        if balance_applied:
            if payment_input.entity_type == "customer":
                await db_manager.db.customers.update_one(
                    {"id": payment_input.entity_id},
                    {"$inc": {"outstanding_balance": payment_input.amount}},
                )
            elif payment_input.entity_type == "supplier":
                await db_manager.db.suppliers.update_one(
                    {"id": payment_input.entity_id},
                    {"$inc": {"outstanding_balance": payment_input.amount}},
                )
        raise HTTPException(status_code=500, detail="Failed to record payment") from e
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
    current_user: User = Depends(deps.get_admin_user),
):
    """Delete a payment and reverse the balance adjustment on the entity. Admin only."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    payment = await db_manager.db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    amount = payment["amount"]

    # Reverse balance AND reverse FIFO updates on sale/purchase records. Note:
    # a repair_jobs.payment_status this payment flipped to "Paid" (see
    # create_payment) is NOT reverted here -- there's no stored link back to
    # which repair(s) a given payment covered, so that would need a guess.
    if payment["entity_type"] == "customer":
        await db_manager.db.customers.update_one(
            {"id": payment["entity_id"]},
            {"$inc": {"outstanding_balance": amount}},
        )
        # Reverse FIFO: find most recently paid sales and restore their due_amount
        # (reverse order — newest paid first, since FIFO applied to oldest first)
        paid_sales = await db_manager.db.sales.find(
            {"customer_id": payment["entity_id"], "paid_amount": {"$gt": 0}},
            {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1}
        ).sort("created_at", -1).to_list(1000)

        remaining = amount
        for sale in paid_sales:
            if remaining <= 0:
                break
            # How much can we reverse from this sale's paid_amount?
            reversible = min(remaining, sale.get("paid_amount", 0))
            if reversible > 0:
                new_paid = sale.get("paid_amount", 0) - reversible
                new_due = sale.get("due_amount", 0) + reversible
                await db_manager.db.sales.update_one(
                    {"id": sale["id"]},
                    {"$set": {"paid_amount": new_paid, "due_amount": new_due}}
                )
                remaining -= reversible

    elif payment["entity_type"] == "supplier":
        await db_manager.db.suppliers.update_one(
            {"id": payment["entity_id"]},
            {"$inc": {"outstanding_balance": amount}},
        )
        # Reverse FIFO: find most recently paid purchases and restore their due_amount
        paid_purchases = await db_manager.db.purchases.find(
            {"supplier_id": payment["entity_id"], "paid_amount": {"$gt": 0}},
            {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1}
        ).sort("created_at", -1).to_list(1000)

        remaining = amount
        for purchase in paid_purchases:
            if remaining <= 0:
                break
            reversible = min(remaining, purchase.get("paid_amount", 0))
            if reversible > 0:
                new_paid = purchase.get("paid_amount", 0) - reversible
                new_due = purchase.get("due_amount", 0) + reversible
                await db_manager.db.purchases.update_one(
                    {"id": purchase["id"]},
                    {"$set": {"paid_amount": new_paid, "due_amount": new_due}}
                )
                remaining -= reversible

    await db_manager.db.payments.delete_one({"id": payment_id})
    return {"message": "Payment deleted and records reversed successfully"}
