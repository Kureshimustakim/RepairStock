"""
Sync endpoints for offline-capable, multi-device clients (Phase 1 groundwork).

The backend remains the sole source of truth. A device pulls everything
changed since its last sync, and pushes a batch of operations it queued
while offline/disconnected. Each pushed operation is applied by calling the
exact same endpoint function a normal live request would use, so business
logic (atomic stock updates, balance adjustments, FIFO payment allocation)
is never duplicated here.
"""
from typing import List, Optional, Any, Dict, Literal
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from app.api import deps
from app.db.session import db_manager
from app.models.user import User
from app.api.v1.endpoints import customers, suppliers, sales, purchases, payments, products, repair
from app.models.customer import CustomerCreate
from app.models.supplier import SupplierCreate
from app.models.sales import SaleCreate
from app.models.purchases import PurchaseCreate
from app.models.payment import PaymentCreate
from app.models.product import ProductCreate
from app.models.repair import RepairJobCreate, RepairJobUpdate

router = APIRouter()

# Maps a sync entity name to its Mongo collection.
SYNC_COLLECTIONS = {
    "products": "products",
    "customers": "customers",
    "suppliers": "suppliers",
    "sales": "sales",
    "purchases": "purchases",
    "payments": "payments",
    "repairs": "repair_jobs",
}

# Every entity's delete is admin-only on its regular endpoint. Calling the
# endpoint function directly (below) skips FastAPI's dependency injection,
# so that check has to be re-applied here explicitly.
_ADMIN_ONLY_ACTIONS = {"delete"}


@router.get("/pull")
async def pull_changes(
    since: str = Query(..., description="ISO timestamp; returns records changed after this"),
    current_user: User = Depends(deps.get_current_user),
):
    """Everything created or updated since `since`, per collection — what a
    device calls on reconnect to catch up on other devices' changes."""
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    collections: Dict[str, list] = {}
    for name, collection in SYNC_COLLECTIONS.items():
        docs = await db_manager.db[collection].find(
            {"updated_at": {"$gt": since}}, {"_id": 0}
        ).to_list(5000)
        collections[name] = docs

    return {
        "since": since,
        "server_time": datetime.now(timezone.utc).isoformat(),
        "collections": collections,
    }


class SyncOperation(BaseModel):
    op_id: str
    entity: Literal["product", "customer", "supplier", "sale", "purchase", "payment", "repair"]
    action: Literal["create", "update", "delete"]
    entity_id: Optional[str] = None  # required for update/delete
    payload: Optional[Dict[str, Any]] = None  # required for create/update


class SyncPushRequest(BaseModel):
    operations: List[SyncOperation]


@router.post("/push")
async def push_changes(
    request: SyncPushRequest,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Apply a batch of queued client operations in order. Returns a
    per-operation result so the client's sync engine can distinguish a
    successful apply from a flagged conflict (e.g. insufficient stock)
    instead of losing track of either."""
    results = []
    for op in request.operations:
        try:
            if op.action in _ADMIN_ONLY_ACTIONS and current_user.role != "admin":
                raise HTTPException(status_code=403, detail="Admin permission required")
            data = await _apply_operation(op, current_user)
            results.append({"op_id": op.op_id, "status": "applied", "data": data})
        except HTTPException as e:
            results.append({
                "op_id": op.op_id,
                "status": "conflict",
                "reason": e.detail,
                "status_code": e.status_code,
            })
        except Exception as e:
            results.append({"op_id": op.op_id, "status": "error", "reason": str(e)})
    return {"results": results}


async def _apply_operation(op: SyncOperation, current_user: User):
    payload = op.payload or {}

    if op.entity == "product":
        if op.action == "create":
            return await products.create_product(ProductCreate(**payload), current_user)
        if op.action == "update":
            return await products.update_product(op.entity_id, ProductCreate(**payload), current_user)
        return await products.delete_product(op.entity_id, current_user)

    if op.entity == "customer":
        if op.action == "create":
            return await customers.create_customer(CustomerCreate(**payload), current_user)
        if op.action == "update":
            return await customers.update_customer(op.entity_id, CustomerCreate(**payload), current_user)
        return await customers.delete_customer(op.entity_id, current_user)

    if op.entity == "supplier":
        if op.action == "create":
            return await suppliers.create_supplier(SupplierCreate(**payload), current_user)
        if op.action == "update":
            return await suppliers.update_supplier(op.entity_id, SupplierCreate(**payload), current_user)
        return await suppliers.delete_supplier(op.entity_id, current_user)

    if op.entity == "sale":
        if op.action == "create":
            return await sales.create_sale(SaleCreate(**payload), current_user)
        if op.action == "delete":
            return await sales.cancel_sale(op.entity_id, current_user)
        raise HTTPException(status_code=400, detail="Sales only support create/delete via sync")

    if op.entity == "purchase":
        if op.action == "create":
            return await purchases.create_purchase(PurchaseCreate(**payload), current_user)
        if op.action == "update":
            return await purchases.update_purchase(op.entity_id, PurchaseCreate(**payload), current_user)
        return await purchases.delete_purchase(op.entity_id, current_user)

    if op.entity == "payment":
        if op.action == "create":
            return await payments.create_payment(PaymentCreate(**payload), current_user)
        if op.action == "delete":
            return await payments.delete_payment(op.entity_id, current_user)
        raise HTTPException(status_code=400, detail="Payments only support create/delete via sync")

    if op.entity == "repair":
        if op.action == "create":
            return await repair.create_repair_job(RepairJobCreate(**payload), current_user)
        if op.action == "update":
            # Repair jobs are looked up by their sequential job_id, not the
            # UUID `id` — a repair created and updated in the same offline
            # batch can't be resolved purely server-side. The Phase 2/3 sync
            # engine must apply creates before dependent updates and use the
            # job_id the create response returns for any follow-up update.
            return await repair.update_repair_job(op.entity_id, RepairJobUpdate(**payload), current_user)
        raise HTTPException(status_code=400, detail="Repair jobs don't support delete via sync")

    raise HTTPException(status_code=400, detail=f"Unknown entity: {op.entity}")
