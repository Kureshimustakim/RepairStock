from typing import List, Optional
from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo import ReturnDocument
from app.api import deps
from app.db.session import db_manager
from app.models.purchases import Purchase, PurchaseCreate
from app.models.user import User

router = APIRouter()


async def generate_reference_number(supplier_id: str) -> str:
    """Per-supplier sequential reference (PO-001, PO-002, ...) -- an internal
    tracking number for purchases where no real supplier invoice was received,
    distinct from the optional manually-entered invoice_number."""
    counter = await db_manager.db.counters.find_one_and_update(
        {"_id": f"purchase_ref:{supplier_id}"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return f"PO-{counter['seq']:03d}"


@router.post("/", response_model=Purchase)
async def create_purchase(
    purchase_input: PurchaseCreate, current_user: User = Depends(deps.get_current_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    purchase_dict = purchase_input.model_dump()
    if not purchase_dict.get("id"):
        purchase_dict.pop("id", None)
    purchase_dict["created_by"] = current_user.username
    purchase_dict["reference_number"] = await generate_reference_number(purchase_input.supplier_id)
    purchase_obj = Purchase(**purchase_dict)
    doc = purchase_obj.model_dump()

    updated_stock = []
    supplier_balance_applied = False
    try:
        # Update product stock, and roll the product's default supplier/cost
        # forward to this purchase -- the same product bought from a
        # different supplier next time will overwrite these again, so they
        # always reflect the most recent buy (each Purchase itself still
        # keeps its own supplier + price regardless of this).
        for item in purchase_input.items:
            existing_product = await db_manager.db.products.find_one(
                {"id": item.product_id}, {"_id": 0, "cost_price": 1, "name": 1, "current_stock": 1}
            )
            if existing_product is None:
                raise HTTPException(
                    status_code=404, detail=f"Product not found: {item.product_id}"
                )
            result = await db_manager.db.products.update_one(
                {"id": item.product_id},
                {
                    "$inc": {"current_stock": item.quantity},
                    "$set": {
                        "supplier_id": purchase_input.supplier_id,
                        "cost_price": item.price,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    },
                },
            )
            updated_stock.append(item)
            old_stock = existing_product.get("current_stock", 0)
            # Same inventory_audit collection the Stock History dialog reads,
            # so a purchase shows up alongside manual adjustments in one
            # timeline, and its brand tag (e.g. "Mercury"/"FLYCDI") rolls up
            # into that product's per-brand totals.
            await db_manager.db.inventory_audit.insert_one({
                "event": "purchase",
                "product_id": item.product_id,
                "product_name": existing_product.get("name"),
                "old_stock": old_stock,
                "new_stock": old_stock + item.quantity,
                "quantity": item.quantity,
                "reason": f"Purchase from {purchase_input.supplier_name}",
                "notes": None,
                "brand": item.brand,
                "created_by": current_user.username,
                "created_at": doc["created_at"],
            })
            if existing_product.get("cost_price") != item.price:
                await db_manager.db.product_price_history.insert_one({
                    "id": str(uuid.uuid4()),
                    "product_id": item.product_id,
                    "product_name": existing_product.get("name"),
                    "old_cost_price": existing_product.get("cost_price"),
                    "new_cost_price": item.price,
                    "old_retail_price": None,
                    "new_retail_price": None,
                    "old_wholesale_price": None,
                    "new_wholesale_price": None,
                    "changed_by": f"{current_user.username} (via purchase)",
                    "created_at": doc["created_at"],
                })

        # Update supplier balance
        supplier_result = await db_manager.db.suppliers.update_one(
            {"id": purchase_input.supplier_id},
            {
                "$inc": {
                    "total_supplied": purchase_input.total,
                    "outstanding_balance": purchase_input.due_amount,
                }
            },
        )
        if supplier_result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Supplier not found")
        supplier_balance_applied = True

        await db_manager.db.purchases.insert_one(doc)
    except HTTPException:
        for item in updated_stock:
            await db_manager.db.products.update_one(
                {"id": item.product_id}, {"$inc": {"current_stock": -item.quantity}}
            )
        if supplier_balance_applied:
            await db_manager.db.suppliers.update_one(
                {"id": purchase_input.supplier_id},
                {
                    "$inc": {
                        "total_supplied": -purchase_input.total,
                        "outstanding_balance": -purchase_input.due_amount,
                    }
                },
            )
        raise
    except Exception as e:
        for item in updated_stock:
            await db_manager.db.products.update_one(
                {"id": item.product_id}, {"$inc": {"current_stock": -item.quantity}}
            )
        if supplier_balance_applied:
            await db_manager.db.suppliers.update_one(
                {"id": purchase_input.supplier_id},
                {
                    "$inc": {
                        "total_supplied": -purchase_input.total,
                        "outstanding_balance": -purchase_input.due_amount,
                    }
                },
            )
        raise HTTPException(status_code=500, detail="Failed to create purchase") from e

    # Auto-create payment record if paid_amount > 0 (audit trail)
    if purchase_input.paid_amount > 0:
        try:
            from app.models.payment import Payment
            payment_dict = {
                "entity_type": "supplier",
                "entity_id": purchase_input.supplier_id,
                "entity_name": purchase_input.supplier_name,
                "amount": purchase_input.paid_amount,
                "payment_method": purchase_input.payment_method,
                "notes": f"Payment at purchase (Purchase #{purchase_obj.id[:8]})",
                "created_by": current_user.username,
            }
            payment_obj_record = Payment(**payment_dict)
            await db_manager.db.payments.insert_one(payment_obj_record.model_dump())
        except Exception:
            pass  # Non-critical

    return purchase_obj

def _build_purchase_query(start_date: Optional[str], end_date: Optional[str], search: Optional[str]) -> dict:
    query = {}
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}
    if search:
        query["supplier_name"] = {"$regex": search, "$options": "i"}
    return query


@router.get("/", response_model=List[Purchase])
async def get_purchases(
    skip: int = 0,
    limit: int = 50,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    query = _build_purchase_query(start_date, end_date, search)
    purchases = (
        await db_manager.db.purchases.find(query, {"_id": 0})
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return purchases


@router.get("/summary")
async def get_purchases_summary(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    """Aggregate totals independent of pagination, so stat tiles stay accurate
    once the list itself only loads a page at a time."""
    query = _build_purchase_query(start_date, end_date, search)
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    pipeline = [
        {"$match": query},
        {"$facet": {
            "totals": [
                {"$group": {"_id": None, "count": {"$sum": 1}, "total_value": {"$sum": "$total"}, "total_due": {"$sum": "$due_amount"}}},
            ],
            "overdue": [
                {"$match": {
                    "due_amount": {"$gt": 0},
                    "due_date": {"$nin": [None, ""]},
                    "$expr": {"$lt": [{"$substrCP": ["$due_date", 0, 10]}, today_str]},
                }},
                {"$count": "count"},
            ],
        }},
    ]
    result = await db_manager.db.purchases.aggregate(pipeline).to_list(1)
    totals_rows = result[0]["totals"] if result else []
    overdue_rows = result[0]["overdue"] if result else []
    if not totals_rows:
        return {"count": 0, "total_value": 0, "total_due": 0, "overdue_count": overdue_rows[0]["count"] if overdue_rows else 0}
    return {
        "count": totals_rows[0]["count"],
        "total_value": totals_rows[0]["total_value"],
        "total_due": totals_rows[0]["total_due"],
        "overdue_count": overdue_rows[0]["count"] if overdue_rows else 0,
    }


@router.get("/{purchase_id}", response_model=Purchase)
async def get_purchase(
    purchase_id: str, current_user: User = Depends(deps.get_current_user)
):
    purchase = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return Purchase(**purchase)


@router.put("/{purchase_id}", response_model=Purchase)
async def update_purchase(
    purchase_id: str,
    purchase_input: PurchaseCreate,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Update a purchase — adjusts stock and supplier balance based on differences."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    old_purchase = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not old_purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")

    # Confirm the (possibly new) supplier exists before touching any stock,
    # so a bad supplier_id can't leave a half-applied stock reconciliation.
    new_supplier = await db_manager.db.suppliers.find_one({"id": purchase_input.supplier_id}, {"_id": 0, "id": 1})
    if not new_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    # --- Reconcile stock via net per-product delta (old items vs new items),
    # not reverse-then-reapply -- that could transiently or permanently drive
    # current_stock negative if some of the old purchase's stock has already
    # been sold elsewhere. Only a net *decrease* needs a floor check.
    old_qty_map = {}
    for item in old_purchase.get("items", []):
        old_qty_map[item["product_id"]] = old_qty_map.get(item["product_id"], 0) + item["quantity"]

    new_qty_map = {}
    for item in purchase_input.items:
        new_qty_map[item.product_id] = new_qty_map.get(item.product_id, 0) + item.quantity

    all_product_ids = set(old_qty_map.keys()) | set(new_qty_map.keys())
    applied_deltas = []
    try:
        for pid in all_product_ids:
            delta = new_qty_map.get(pid, 0) - old_qty_map.get(pid, 0)
            if delta > 0:
                result = await db_manager.db.products.update_one(
                    {"id": pid},
                    {"$inc": {"current_stock": delta}},
                )
                if result.matched_count == 0:
                    raise HTTPException(status_code=404, detail=f"Product not found: {pid}")
                applied_deltas.append((pid, delta))
            elif delta < 0:
                result = await db_manager.db.products.update_one(
                    {"id": pid, "current_stock": {"$gte": -delta}},
                    {"$inc": {"current_stock": delta}},
                )
                if result.matched_count == 0:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Insufficient stock to reduce quantity for product {pid}",
                    )
                applied_deltas.append((pid, delta))
    except HTTPException:
        for pid, delta in applied_deltas:
            await db_manager.db.products.update_one(
                {"id": pid},
                {"$inc": {"current_stock": -delta}},
            )
        raise

    # --- Reverse old supplier balance, apply new (supplier already confirmed to exist) ---
    old_supplier_id = old_purchase.get("supplier_id")
    if old_supplier_id:
        await db_manager.db.suppliers.update_one(
            {"id": old_supplier_id},
            {
                "$inc": {
                    "total_supplied": -old_purchase.get("total", 0),
                    "outstanding_balance": -old_purchase.get("due_amount", 0),
                }
            },
        )

    await db_manager.db.suppliers.update_one(
        {"id": purchase_input.supplier_id},
        {
            "$inc": {
                "total_supplied": purchase_input.total,
                "outstanding_balance": purchase_input.due_amount,
            }
        },
    )

    # --- Update the purchase document ---
    update_doc = purchase_input.model_dump()
    update_doc.pop("id", None)
    update_doc["created_by"] = old_purchase.get("created_by", current_user.username)
    # reference_number is assigned once at creation and never regenerated
    update_doc["reference_number"] = old_purchase.get("reference_number")
    update_doc["updated_at"] = datetime.now(timezone.utc).isoformat()

    await db_manager.db.purchases.update_one(
        {"id": purchase_id}, {"$set": update_doc}
    )

    updated = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    return Purchase(**updated)


@router.delete("/{purchase_id}")
async def delete_purchase(
    purchase_id: str,
    current_user: User = Depends(deps.get_admin_user),
):
    """Delete a purchase — reverses stock and supplier balance. Admin only."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    purchase = await db_manager.db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")

    # Reverse stock (atomic pipeline update — floors at 0 without a separate
    # read, avoiding a lost-update race if stock changes concurrently)
    for item in purchase.get("items", []):
        await db_manager.db.products.update_one(
            {"id": item["product_id"]},
            [{"$set": {"current_stock": {"$max": [0, {"$subtract": ["$current_stock", item["quantity"]]}]}}}],
        )

    # Reverse supplier balance
    if purchase.get("supplier_id"):
        await db_manager.db.suppliers.update_one(
            {"id": purchase["supplier_id"]},
            {
                "$inc": {
                    "total_supplied": -purchase.get("total", 0),
                    "outstanding_balance": -purchase.get("due_amount", 0),
                }
            },
        )

    # Delete related payment records (auto-created at purchase time)
    await db_manager.db.payments.delete_many(
        {"notes": {"$regex": f"Purchase #{purchase_id[:8]}"}}
    )

    # Delete the purchase
    await db_manager.db.purchases.delete_one({"id": purchase_id})

    return {"message": "Purchase deleted — stock and supplier balance reversed"}
