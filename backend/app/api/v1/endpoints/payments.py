from typing import List, Optional
import re
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.core import security
from app.db.session import db_manager
from app.models.payment import Payment, PaymentCreate, PaymentUpdate
from app.models.user import User

router = APIRouter()


async def _apply_payment_effects(entity_type: str, entity_id: str, amount: float) -> None:
    """Validates `amount` against the entity's outstanding balance, applies
    it (balance decrement + FIFO reconciliation against unpaid sales/
    purchases/repairs), and raises HTTPException(400/404) on failure.
    Shared by create_payment and update_payment (the latter calls this
    *after* reversing the payment being edited, so the check is against
    the balance as if this payment didn't exist yet)."""
    if entity_type == "customer":
        entity = await db_manager.db.customers.find_one(
            {"id": entity_id}, {"_id": 0, "outstanding_balance": 1}
        )
        if not entity:
            raise HTTPException(status_code=404, detail="Customer not found")

        stored_balance = entity.get("outstanding_balance", 0)
        unpaid_sales = await db_manager.db.sales.find(
            {"customer_id": entity_id, "due_amount": {"$gt": 0}},
            {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1, "created_at": 1}
        ).sort("created_at", 1).to_list(1000)
        unpaid_repairs = await db_manager.db.repair_jobs.find(
            {"customer_id": entity_id, "status": "Delivered", "payment_status": "Unpaid"},
            {"_id": 0, "job_id": 1, "actual_cost": 1, "cost_estimate": 1, "advance": 1, "created_at": 1}
        ).sort("created_at", 1).to_list(1000)

        def _repair_due(r):
            cost = r.get("actual_cost") or r.get("cost_estimate", 0)
            return max(0, cost - r.get("advance", 0))

        actual_due = sum(s.get("due_amount", 0) for s in unpaid_sales) + sum(
            _repair_due(r) for r in unpaid_repairs
        )
        effective_balance = max(stored_balance, actual_due)

        if amount > effective_balance:
            raise HTTPException(
                status_code=400,
                detail=f"Payment amount (₹{amount:.2f}) exceeds outstanding balance (₹{effective_balance:.2f})"
            )

        if stored_balance != actual_due:
            await db_manager.db.customers.update_one(
                {"id": entity_id}, {"$set": {"outstanding_balance": actual_due}}
            )

        await db_manager.db.customers.update_one(
            {"id": entity_id}, {"$inc": {"outstanding_balance": -amount}}
        )

        remaining = amount
        for sale in unpaid_sales:
            if remaining <= 0:
                break
            take = min(remaining, sale.get("due_amount", 0))
            await db_manager.db.sales.update_one(
                {"id": sale["id"]},
                {"$set": {
                    "paid_amount": sale.get("paid_amount", 0) + take,
                    "due_amount": sale.get("due_amount", 0) - take,
                }}
            )
            remaining -= take

        for repair in unpaid_repairs:
            if remaining <= 0:
                break
            due = _repair_due(repair)
            if due > 0 and remaining >= due:
                await db_manager.db.repair_jobs.update_one(
                    {"job_id": repair["job_id"]}, {"$set": {"payment_status": "Paid"}}
                )
                remaining -= due

    elif entity_type == "supplier":
        entity = await db_manager.db.suppliers.find_one(
            {"id": entity_id}, {"_id": 0, "outstanding_balance": 1}
        )
        if not entity:
            raise HTTPException(status_code=404, detail="Supplier not found")

        stored_balance = entity.get("outstanding_balance", 0)
        unpaid_purchases = await db_manager.db.purchases.find(
            {"supplier_id": entity_id, "due_amount": {"$gt": 0}},
            {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1, "created_at": 1}
        ).sort("created_at", 1).to_list(1000)
        actual_due = sum(p.get("due_amount", 0) for p in unpaid_purchases)
        effective_balance = max(stored_balance, actual_due)

        if amount > effective_balance:
            raise HTTPException(
                status_code=400,
                detail=f"Payment amount (₹{amount:.2f}) exceeds outstanding balance (₹{effective_balance:.2f})"
            )

        if stored_balance != actual_due:
            await db_manager.db.suppliers.update_one(
                {"id": entity_id}, {"$set": {"outstanding_balance": actual_due}}
            )

        await db_manager.db.suppliers.update_one(
            {"id": entity_id}, {"$inc": {"outstanding_balance": -amount}}
        )

        remaining = amount
        for purchase in unpaid_purchases:
            if remaining <= 0:
                break
            take = min(remaining, purchase.get("due_amount", 0))
            await db_manager.db.purchases.update_one(
                {"id": purchase["id"]},
                {"$set": {
                    "paid_amount": purchase.get("paid_amount", 0) + take,
                    "due_amount": purchase.get("due_amount", 0) - take,
                }}
            )
            remaining -= take

    elif entity_type == "expense":
        pass

    else:
        raise HTTPException(status_code=400, detail="Invalid entity type")


async def _reverse_payment_effects(payment: dict) -> None:
    """Undoes the balance + FIFO reconciliation a payment applied, without
    deleting the payment document itself. Shared by delete_payment and
    update_payment. Note: a repair_jobs.payment_status this payment flipped
    to "Paid" is NOT reverted -- there's no stored link back to which
    repair(s) a given payment covered, so that would need a guess."""
    amount = payment["amount"]

    if payment["entity_type"] == "customer":
        await db_manager.db.customers.update_one(
            {"id": payment["entity_id"]}, {"$inc": {"outstanding_balance": amount}}
        )
        paid_sales = await db_manager.db.sales.find(
            {"customer_id": payment["entity_id"], "paid_amount": {"$gt": 0}},
            {"_id": 0, "id": 1, "total": 1, "paid_amount": 1, "due_amount": 1}
        ).sort("created_at", -1).to_list(1000)

        remaining = amount
        for sale in paid_sales:
            if remaining <= 0:
                break
            reversible = min(remaining, sale.get("paid_amount", 0))
            if reversible > 0:
                await db_manager.db.sales.update_one(
                    {"id": sale["id"]},
                    {"$set": {
                        "paid_amount": sale.get("paid_amount", 0) - reversible,
                        "due_amount": sale.get("due_amount", 0) + reversible,
                    }}
                )
                remaining -= reversible

    elif payment["entity_type"] == "supplier":
        await db_manager.db.suppliers.update_one(
            {"id": payment["entity_id"]}, {"$inc": {"outstanding_balance": amount}}
        )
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
                await db_manager.db.purchases.update_one(
                    {"id": purchase["id"]},
                    {"$set": {
                        "paid_amount": purchase.get("paid_amount", 0) - reversible,
                        "due_amount": purchase.get("due_amount", 0) + reversible,
                    }}
                )
                remaining -= reversible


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

    try:
        await _apply_payment_effects(payment_input.entity_type, payment_input.entity_id, payment_input.amount)
        await db_manager.db.payments.insert_one(doc)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to record payment") from e
    return payment_obj

def _build_payment_query(search: Optional[str], start_date: Optional[str], end_date: Optional[str]) -> dict:
    query = {}
    if search:
        pattern = re.escape(security.sanitize_input(search, max_length=200))
        query["entity_name"] = {"$regex": pattern, "$options": "i"}
    if start_date or end_date:
        date_query = {}
        if start_date:
            date_query["$gte"] = start_date
        if end_date:
            date_query["$lte"] = end_date
        query["created_at"] = date_query
    return query


@router.get("/", response_model=List[Payment])
async def get_payments(
    skip: int = 0,
    limit: int = 1000,
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    query = _build_payment_query(search, start_date, end_date)
    payments = (
        await db_manager.db.payments.find(query, {"_id": 0})
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return payments


@router.get("/summary")
async def get_payments_summary(current_user: User = Depends(deps.get_current_user)):
    """Received/paid/expense totals plus a top-5-per-type entity breakdown,
    computed over the whole payments collection (not the search/date filter)
    -- matches the stat cards' original behavior of staying constant while
    only the visible list below them is filtered. Kept as one aggregation
    instead of pulling every payment into Python to reduce()."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    def _totals_branch(entity_type: str):
        return [
            {"$match": {"entity_type": entity_type}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
        ]

    def _top_branch(entity_type: str):
        return [
            {"$match": {"entity_type": entity_type}},
            {"$group": {
                "_id": "$entity_id",
                "entity_name": {"$first": "$entity_name"},
                "total": {"$sum": "$amount"},
                "count": {"$sum": 1},
            }},
            {"$sort": {"total": -1}},
            {"$limit": 5},
        ]

    pipeline = [
        # Newest-first, so $first within each per-entity group below picks
        # the most recent payment's entity_name -- same as the old frontend
        # reduce() over an already newest-first list.
        {"$sort": {"created_at": -1}},
        {"$facet": {
            "received_total": _totals_branch("customer"),
            "paid_total": _totals_branch("supplier"),
            "expenses_total": _totals_branch("expense"),
            "top_customer": _top_branch("customer"),
            "top_supplier": _top_branch("supplier"),
            "top_expenses": _top_branch("expense"),
        }},
    ]
    result = await db_manager.db.payments.aggregate(pipeline).to_list(1)
    facets = result[0] if result else {}

    def _total_of(key):
        rows = facets.get(key) or []
        return rows[0]["total"] if rows else 0

    def _top_of(key):
        return [{"entity_name": r.get("entity_name"), "total": r["total"], "count": r["count"]} for r in facets.get(key) or []]

    return {
        "received": _total_of("received_total"),
        "paid": _total_of("paid_total"),
        "expenses": _total_of("expenses_total"),
        "top_customer": _top_of("top_customer"),
        "top_supplier": _top_of("top_supplier"),
        "top_expenses": _top_of("top_expenses"),
    }


@router.put("/{payment_id}", response_model=Payment)
async def update_payment(
    payment_id: str,
    payment_update: PaymentUpdate,
    current_user: User = Depends(deps.get_admin_user),
):
    """Edits a payment's amount in place -- reverses its old effect, validates
    and applies the new amount, same reconciliation either endpoint already
    does, just without the delete-then-manually-recreate round trip. Admin
    only, matching delete_payment's permission level (both mutate settled
    financial history)."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    payment = await db_manager.db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    if payment_update.amount == payment["amount"]:
        return Payment(**payment)

    await _reverse_payment_effects(payment)
    try:
        await _apply_payment_effects(payment["entity_type"], payment["entity_id"], payment_update.amount)
    except HTTPException:
        # Put the original amount's effect back so a rejected edit (e.g. new
        # amount exceeds balance) doesn't leave the entity mid-reversal.
        await _apply_payment_effects(payment["entity_type"], payment["entity_id"], payment["amount"])
        raise

    await db_manager.db.payments.update_one(
        {"id": payment_id}, {"$set": {"amount": payment_update.amount}}
    )
    updated = await db_manager.db.payments.find_one({"id": payment_id}, {"_id": 0})
    return Payment(**updated)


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

    await _reverse_payment_effects(payment)
    await db_manager.db.payments.delete_one({"id": payment_id})
    return {"message": "Payment deleted and records reversed successfully"}
