from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import Response
from pymongo import ReturnDocument
from app.api import deps
from app.db.session import db_manager
from app.core import security
from app.models.repair import RepairJob, RepairJobCreate, RepairJobUpdate
from app.models.payment import Payment
from app.models.user import User
from app.services.sms import send_repair_status_sms
from app.core.security import BoundedRateLimiter
from app.services.receipt_pdf import build_receipt_pdf
import logging

# rate limiting for public tracking (prevent brute force)
_PUBLIC_TRACKING_WINDOW = 60 * 60  # 1 hour
_PUBLIC_TRACKING_LIMIT = 20
_PUBLIC_TRACKING_MAX_IPS = 10000  # Max tracked IPs to prevent memory exhaustion

_public_tracking_limiter = BoundedRateLimiter(
    max_ips=_PUBLIC_TRACKING_MAX_IPS,
    window=_PUBLIC_TRACKING_WINDOW,
    limit=_PUBLIC_TRACKING_LIMIT,
)


router = APIRouter()
logger = logging.getLogger(__name__)

TERMINAL_STATUSES = ["Cancelled", "Unrepairable", "Returned Without Repair"]

async def generate_job_id() -> str:
    """Generate human-readable job ID (e.g., REP-2025-001)"""
    year = datetime.now(timezone.utc).year
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    counter = await db_manager.db.counters.find_one_and_update(
        {"_id": f"repair_jobs:{year}"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return f"REP-{year}-{counter['seq']:03d}"

@router.post("/", response_model=RepairJob)
async def create_repair_job(
    repair_input: RepairJobCreate,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    job_id = await generate_job_id()
    repair_dict = repair_input.model_dump()
    if not repair_dict.get("id"):
        repair_dict.pop("id", None)
    repair_dict["job_id"] = job_id
    repair_dict["status"] = "Received"
    repair_dict["created_by"] = current_user.username

    # A ticket entered with just a typed name/phone (no customer picked from
    # the dropdown) has no customer_id -- auto-link it to an existing walk-in
    # Customer by phone, or create one, same as the completion-time fallback
    # below in update_repair_job. Only ever creates walk_in records; an
    # existing retailer with a matching phone is still linked (not
    # reclassified), but a brand-new customer is never created as a retailer
    # here -- that requires actual portal access.
    if not repair_dict.get("customer_id") and repair_dict.get("customer_phone"):
        existing_customer = await db_manager.db.customers.find_one(
            {"phone": repair_dict["customer_phone"]}, {"_id": 0, "id": 1}
        )
        if existing_customer:
            repair_dict["customer_id"] = existing_customer["id"]
        else:
            from app.models.customer import Customer
            new_customer = Customer(
                name=repair_dict.get("customer_name") or "Walk-in Customer",
                phone=repair_dict["customer_phone"],
                email=repair_dict.get("customer_email"),
                customer_type="walk_in",
            )
            await db_manager.db.customers.insert_one(new_customer.model_dump())
            repair_dict["customer_id"] = new_customer.id

    deducted_parts = []
    try:
        # Deduct inventory for parts used with stock checks
        if repair_input.parts_used:
            for part in repair_input.parts_used:
                result = await db_manager.db.products.update_one(
                    {"id": part.product_id, "current_stock": {"$gte": part.quantity}},
                    {"$inc": {"current_stock": -part.quantity}},
                )
                if result.modified_count == 0:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Insufficient stock for part {part.product_id}",
                    )
                deducted_parts.append(part)

        repair_obj = RepairJob(**repair_dict)
        doc = repair_obj.model_dump()
        await db_manager.db.repair_jobs.insert_one(doc)
    except HTTPException:
        for part in deducted_parts:
            await db_manager.db.products.update_one(
                {"id": part.product_id},
                {"$inc": {"current_stock": part.quantity}},
            )
        raise
    except Exception as e:
        for part in deducted_parts:
            await db_manager.db.products.update_one(
                {"id": part.product_id},
                {"$inc": {"current_stock": part.quantity}},
            )
        raise HTTPException(status_code=500, detail="Failed to create repair job") from e

    # Advance collected at intake is recorded for audit trail only -- repairs
    # stay cash-basis-at-delivery, so this does NOT touch outstanding_balance
    # or total_purchases (those are reconciled once, at delivery).
    if repair_input.advance and repair_input.advance > 0:
        payment_dict = {
            "entity_type": "customer",
            "entity_id": repair_input.customer_id or job_id,
            "entity_name": repair_input.customer_name,
            "amount": repair_input.advance,
            "payment_method": "Advance",
            "notes": f"Advance for repair job {job_id}",
            "created_by": current_user.username,
        }
        payment_obj = Payment(**payment_dict)
        await db_manager.db.payments.insert_one(payment_obj.model_dump())

    logger.info(f"Repair job created: {job_id} by {current_user.username}")
    return repair_obj

def _build_repair_query(status_filter: Optional[str], start_date: Optional[str], end_date: Optional[str], search: Optional[str]) -> dict:
    query = {}
    if status_filter:
        query["status"] = status_filter
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}
    if search:
        query["$or"] = [
            {"customer_name": {"$regex": search, "$options": "i"}},
            {"customer_phone": {"$regex": search, "$options": "i"}},
            {"job_id": {"$regex": search, "$options": "i"}},
        ]
    return query


@router.get("/", response_model=List[RepairJob])
async def get_repair_jobs(
    status_filter: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    query = _build_repair_query(status_filter, start_date, end_date, search)
    jobs = (
        await db_manager.db.repair_jobs.find(query, {"_id": 0})
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return jobs


@router.get("/status-counts")
async def get_repair_status_counts(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Counts per status independent of pagination/status_filter, so the
    filter-pill counts stay accurate once the list itself only loads a page
    at a time. Respects search/date filters (the dimensions a pill count
    should reflect) but never status itself (that's what's being counted)."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    query = _build_repair_query(None, start_date, end_date, search)
    pipeline = [{"$match": query}, {"$group": {"_id": "$status", "count": {"$sum": 1}}}]
    results = await db_manager.db.repair_jobs.aggregate(pipeline).to_list(100)
    counts = {r["_id"]: r["count"] for r in results if r["_id"]}
    counts["All"] = sum(counts.values())
    return counts


@router.get("/notification-counts")
async def get_repair_notification_counts(
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Urgent-in-progress and overdue counts for the layout's notification
    bell, computed server-side instead of pulling every job into the client
    just to filter/count two booleans. Mirrors isInProgress/isOverdue in
    frontend/src/features/repairs/utils/repairStatus.js exactly."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    not_finished = {"status": {"$nin": ["Delivered"] + TERMINAL_STATUSES}}

    result = await db_manager.db.repair_jobs.aggregate([
        {"$match": not_finished},
        {"$facet": {
            "urgent": [
                {"$match": {"is_urgent": True}},
                {"$count": "count"},
            ],
            "overdue": [
                {"$match": {
                    "expected_delivery": {"$nin": [None, ""]},
                    "$expr": {"$lt": [{"$substrCP": ["$expected_delivery", 0, 10]}, today_str]},
                }},
                {"$count": "count"},
            ],
        }},
    ]).to_list(1)

    urgent_rows = result[0]["urgent"] if result else []
    overdue_rows = result[0]["overdue"] if result else []
    return {
        "urgent_count": urgent_rows[0]["count"] if urgent_rows else 0,
        "overdue_count": overdue_rows[0]["count"] if overdue_rows else 0,
    }


@router.get("/{job_id}", response_model=RepairJob)
async def get_repair_job(
    job_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    job = await db_manager.db.repair_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Repair job not found")
    return RepairJob(**job)

@router.put("/{job_id}", response_model=RepairJob)
async def update_repair_job(
    job_id: str,
    repair_update: RepairJobUpdate,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    job = await db_manager.db.repair_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Repair job not found")
    
    update_dict = {}
    old_status = job.get("status")

    # Repairs recorded with just a typed name (no customer picked from the
    # dropdown) have no customer_id, so total_purchases/outstanding_balance
    # reconciliation below -- which is keyed off customer_id -- would
    # silently no-op, and "add to account" credit would have nowhere to
    # post. Auto-link (or create) a Customer by phone the first time such a
    # job completes, same as the sync-retailers pattern in customers.py.
    will_complete_now = bool(job.get("completed_at")) or repair_update.status == "Delivered"
    if not job.get("customer_id") and will_complete_now and job.get("customer_phone"):
        existing_customer = await db_manager.db.customers.find_one(
            {"phone": job["customer_phone"]}, {"_id": 0, "id": 1}
        )
        if existing_customer:
            resolved_customer_id = existing_customer["id"]
        else:
            from app.models.customer import Customer
            new_customer = Customer(
                name=job.get("customer_name") or "Walk-in Customer",
                phone=job["customer_phone"],
                email=job.get("customer_email"),
                customer_type="walk_in",
            )
            await db_manager.db.customers.insert_one(new_customer.model_dump())
            resolved_customer_id = new_customer.id
        update_dict["customer_id"] = resolved_customer_id
        job["customer_id"] = resolved_customer_id

    if repair_update.status:
        update_dict["status"] = repair_update.status
        # Send SMS if status changed to Ready for Delivery or Delivered
        if repair_update.status in ["Ready for Delivery", "Delivered"] and old_status != repair_update.status:
            try:
                send_repair_status_sms(
                    phone_number=job.get("customer_phone", ""),
                    job_id=job_id,
                    status=repair_update.status,
                    device_model=job.get("device_model")
                )
            except Exception as e:
                logger.error(f"Failed to send SMS for job {job_id}: {e}")

        if repair_update.status == "Delivered" and not job.get("completed_at"):
            update_dict["completed_at"] = datetime.now(timezone.utc).isoformat()
            # Count the finalized repair cost toward the customer's purchase
            # history, same as a Sale's total counts immediately (even on
            # credit). Guarded by "not completed_at yet" so this only fires
            # once per job, not again on later edits.
            customer_id = job.get("customer_id")
            if customer_id:
                finalized_cost = (
                    repair_update.actual_cost
                    or job.get("actual_cost")
                    or job.get("cost_estimate", 0)
                )
                if finalized_cost > 0:
                    await db_manager.db.customers.update_one(
                        {"id": customer_id},
                        {"$inc": {"total_purchases": finalized_cost}},
                    )

        if repair_update.status in TERMINAL_STATUSES and not job.get("terminal_at"):
            update_dict["terminal_at"] = datetime.now(timezone.utc).isoformat()
            # The job won't be repaired -- restore any parts already deducted.
            for part in job.get("parts_used") or []:
                pid = part.get("product_id") if isinstance(part, dict) else part.product_id
                qty = part.get("quantity", 0) if isinstance(part, dict) else part.quantity
                if qty > 0:
                    await db_manager.db.products.update_one(
                        {"id": pid},
                        {"$inc": {"current_stock": qty}},
                    )
    
    if repair_update.customer_name is not None:
        update_dict["customer_name"] = repair_update.customer_name

    if repair_update.customer_phone is not None:
        update_dict["customer_phone"] = repair_update.customer_phone

    if repair_update.customer_email is not None:
        update_dict["customer_email"] = repair_update.customer_email

    if repair_update.device_brand is not None:
        update_dict["device_brand"] = repair_update.device_brand

    if repair_update.device_model is not None:
        update_dict["device_model"] = repair_update.device_model

    if repair_update.imei is not None:
        update_dict["imei"] = repair_update.imei

    if repair_update.problem is not None:
        update_dict["problem"] = repair_update.problem

    if repair_update.cost_estimate is not None:
        update_dict["cost_estimate"] = repair_update.cost_estimate

    if repair_update.actual_cost is not None:
        update_dict["actual_cost"] = repair_update.actual_cost

    if repair_update.advance is not None:
        update_dict["advance"] = repair_update.advance

    if repair_update.expected_delivery is not None:
        update_dict["expected_delivery"] = repair_update.expected_delivery

    if repair_update.payment_method is not None:
        update_dict["payment_method"] = repair_update.payment_method

    if repair_update.notes is not None:
        update_dict["notes"] = repair_update.notes

    if repair_update.image_url is not None:
        update_dict["image_url"] = repair_update.image_url

    if repair_update.is_urgent is not None:
        update_dict["is_urgent"] = repair_update.is_urgent

    if repair_update.parts_used is not None:
        if job.get("status") == "Delivered":
            raise HTTPException(
                status_code=400,
                detail="Parts used cannot be changed after a repair has been delivered",
            )
        # Deduct inventory for new parts (compare with existing parts).
        # Must be `or []`, not `.get(key, [])` -- every job is created with
        # parts_used explicitly stored as None (the model's default), so the
        # dict-default form never kicks in and the first parts update on any
        # job crashes iterating over None.
        old_parts = job.get("parts_used") or []
        old_parts_map = {}
        for p in old_parts:
            pid = p.get("product_id") if isinstance(p, dict) else p.product_id
            qty = p.get("quantity", 0) if isinstance(p, dict) else p.quantity
            old_parts_map[pid] = old_parts_map.get(pid, 0) + qty

        new_parts_map = {}
        for p in repair_update.parts_used:
            new_parts_map[p.product_id] = new_parts_map.get(p.product_id, 0) + p.quantity

        # Calculate the delta for each product and deduct/restore accordingly
        all_product_ids = set(list(old_parts_map.keys()) + list(new_parts_map.keys()))
        deducted_deltas = []
        try:
            for pid in all_product_ids:
                old_qty = old_parts_map.get(pid, 0)
                new_qty = new_parts_map.get(pid, 0)
                delta = new_qty - old_qty  # positive = need to deduct more
                if delta > 0:
                    result = await db_manager.db.products.update_one(
                        {"id": pid, "current_stock": {"$gte": delta}},
                        {"$inc": {"current_stock": -delta}},
                    )
                    if result.modified_count == 0:
                        raise HTTPException(
                            status_code=409,
                            detail=f"Insufficient stock for part {pid}",
                        )
                    deducted_deltas.append((pid, delta))
                elif delta < 0:
                    # Restore stock for removed parts
                    await db_manager.db.products.update_one(
                        {"id": pid},
                        {"$inc": {"current_stock": -delta}},  # -delta is positive
                    )
        except HTTPException:
            # Rollback any deductions made in this loop
            for pid, qty in deducted_deltas:
                await db_manager.db.products.update_one(
                    {"id": pid},
                    {"$inc": {"current_stock": qty}},
                )
            raise

        update_dict["parts_used"] = [p.model_dump() for p in repair_update.parts_used]

    # Reconcile customer.outstanding_balance for whatever this update changes
    # about completion/payment state -- handles complete-then-pay-later,
    # complete-and-pay-together (net zero), and un-marking Paid back to
    # Unpaid, regardless of order. Computed once here so both the status
    # block above and the payment_status block below stay in sync with it.
    was_completed = bool(job.get("completed_at"))
    was_paid = job.get("payment_status") == "Paid"
    will_be_completed = was_completed or repair_update.status == "Delivered"
    will_be_paid = (
        repair_update.payment_status
        if repair_update.payment_status is not None
        else job.get("payment_status")
    ) == "Paid"

    reconcile_customer_id = job.get("customer_id")
    if reconcile_customer_id and (was_completed or will_be_completed):
        finalized_cost = (
            repair_update.actual_cost
            if repair_update.actual_cost is not None
            else job.get("actual_cost")
        ) or job.get("cost_estimate", 0)
        advance = (
            repair_update.advance
            if repair_update.advance is not None
            else job.get("advance", 0)
        )
        due_amount = max(0, finalized_cost - advance)

        was_debt = was_completed and not was_paid
        will_be_debt = will_be_completed and not will_be_paid
        if due_amount > 0 and was_debt != will_be_debt:
            balance_delta = due_amount if will_be_debt else -due_amount
            await db_manager.db.customers.update_one(
                {"id": reconcile_customer_id},
                {"$inc": {"outstanding_balance": balance_delta}},
            )

    # Handle payment status change — record payment when marked Paid
    if repair_update.payment_status and repair_update.payment_status != job.get("payment_status"):
        update_dict["payment_status"] = repair_update.payment_status
        if repair_update.payment_status == "Paid":
            finalized_cost = (
                repair_update.actual_cost
                if repair_update.actual_cost is not None
                else job.get("actual_cost")
            ) or job.get("cost_estimate", 0)
            advance = (
                repair_update.advance
                if repair_update.advance is not None
                else job.get("advance", 0)
            )
            # Only the remaining due amount is recorded here -- the advance
            # (if any) was already recorded as its own Payment at intake, so
            # using the full cost again here would double-count it.
            amount = max(0, finalized_cost - advance)
            # Always record the payment so it shows in Payment History, even
            # for walk-ins with no saved customer record.
            if amount > 0:
                customer_id = job.get("customer_id")
                payment_method = repair_update.payment_method or job.get("payment_method") or "Repair"
                payment_dict = {
                    "entity_type": "customer",
                    "entity_id": customer_id or job_id,
                    "entity_name": job.get("customer_name", ""),
                    "amount": amount,
                    "payment_method": payment_method,
                    "notes": f"Payment for repair job {job_id}",
                    "created_by": current_user.username,
                }
                payment_obj = Payment(**payment_dict)
                await db_manager.db.payments.insert_one(payment_obj.model_dump())

    if update_dict:
        update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db_manager.db.repair_jobs.update_one({"job_id": job_id}, {"$set": update_dict})

    updated_job = await db_manager.db.repair_jobs.find_one({"job_id": job_id}, {"_id": 0})
    return RepairJob(**updated_job)

@router.get("/public/tracking")
async def public_repair_tracking(job_id: str, phone_number: str, request: Request):
    """Public endpoint for customers to track repair status without login"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    # Rate limit by client IP to avoid brute-force attempts
    client_ip = request.client.host if request.client else "unknown"

    if _public_tracking_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many tracking attempts from this IP. Please try again later.",
        )
    
    # Sanitize inputs
    sanitized_job_id = security.sanitize_input(job_id, max_length=50)
    sanitized_phone = security.sanitize_input(phone_number, max_length=20)
    
    job = await db_manager.db.repair_jobs.find_one(
        {"job_id": sanitized_job_id, "customer_phone": sanitized_phone},
        {"_id": 0, "customer_email": 0}  # Don't expose email in public endpoint
    )
    
    if not job:
        raise HTTPException(
            status_code=404,
            detail="Repair job not found. Please check your Job ID and phone number."
        )
    
    return {
        "job_id": job.get("job_id"),
        "device_model": job.get("device_model"),
        "status": job.get("status"),
        "problem": job.get("problem"),
        "cost_estimate": job.get("cost_estimate"),
        "actual_cost": job.get("actual_cost"),
        "created_at": job.get("created_at"),
        "updated_at": job.get("updated_at"),
    }


@router.delete("/{job_id}")
async def cancel_repair_job(
    job_id: str,
    current_user: User = Depends(deps.get_admin_user),
):
    """Cancel a repair job — restores parts to inventory. Admin only."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    job = await db_manager.db.repair_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Repair job not found")

    if job.get("status") == "Delivered":
        raise HTTPException(status_code=400, detail="Cannot cancel a delivered repair job")

    # Restore parts to inventory
    if job.get("parts_used"):
        for part in job["parts_used"]:
            pid = part.get("product_id") if isinstance(part, dict) else part.product_id
            qty = part.get("quantity", 0) if isinstance(part, dict) else part.quantity
            if qty > 0:
                await db_manager.db.products.update_one(
                    {"id": pid},
                    {"$inc": {"current_stock": qty}}
                )

    # Delete related payment records
    await db_manager.db.payments.delete_many(
        {"notes": {"$regex": f"repair job {job_id}"}}
    )

    # Delete the repair job
    await db_manager.db.repair_jobs.delete_one({"job_id": job_id})

    return {"message": f"Repair job {job_id} cancelled — parts restored to inventory"}


@router.get("/{job_id}/receipt")
async def get_repair_receipt(
    job_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Generate receipt data for a repair job."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    job = await db_manager.db.repair_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Repair job not found")

    parts_total = 0.0
    if job.get("parts_used"):
        for part in job["parts_used"]:
            qty = part.get("quantity", 0)
            price = part.get("unit_price", 0)
            parts_total += qty * price

    from app.models.shop import ShopProfile
    shop_doc = await db_manager.db.shop_profile.find_one({"_id": "singleton"}, {"_id": 0})
    shop = ShopProfile(**shop_doc) if shop_doc else ShopProfile()

    return {
        "shop_name": shop.shop_name,
        "shop_phone": shop.phone,
        "shop_address": shop.address,
        "shop_receipt_footer": shop.receipt_footer,
        "job_id": job.get("job_id"),
        "date": job.get("created_at"),
        "completed_at": job.get("completed_at"),
        "customer_name": job.get("customer_name"),
        "customer_phone": job.get("customer_phone"),
        "device_brand": job.get("device_brand"),
        "device_model": job.get("device_model"),
        "imei": job.get("imei"),
        "problem": job.get("problem"),
        "status": job.get("status"),
        "parts_used": job.get("parts_used") or [],
        "parts_total": parts_total,
        "cost_estimate": job.get("cost_estimate", 0),
        "actual_cost": job.get("actual_cost"),
        "advance": job.get("advance", 0),
        "expected_delivery": job.get("expected_delivery"),
        "payment_method": job.get("payment_method"),
        "payment_status": job.get("payment_status", "Unpaid"),
        "notes": job.get("notes"),
    }


@router.get("/{job_id}/receipt/pdf")
async def get_repair_receipt_pdf(
    job_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """A proper PDF receipt (rather than a text share), matching the HTML preview's layout."""
    receipt = await get_repair_receipt(job_id, current_user)
    try:
        parts = receipt.get("parts_used") or []
        items = [
            [p.get("product_name"), str(p.get("quantity")), f"Rs {p.get('unit_price')}", f"Rs {p.get('quantity', 0) * p.get('unit_price', 0)}"]
            for p in parts
        ] or [["No parts used", "-", "-", "-"]]
        cost = receipt.get("actual_cost") or receipt.get("cost_estimate", 0)
        paid = receipt.get("payment_status") == "Paid"
        pdf_bytes = build_receipt_pdf(
            shop_name=receipt["shop_name"],
            shop_address=receipt.get("shop_address"),
            shop_phone=receipt.get("shop_phone"),
            doc_id=receipt["job_id"],
            date_str=(receipt.get("date") or "")[:10],
            sections=[
                ("Customer", [
                    ("Name", receipt.get("customer_name") or "-"),
                    ("Phone", receipt.get("customer_phone") or "-"),
                ]),
                ("Device", [
                    ("Model", receipt.get("device_model") or "-"),
                    ("Problem", receipt.get("problem") or "-"),
                ]),
            ],
            items_header=["Part", "Qty", "Price", "Total"],
            items=items,
            subtotal_rows=[],
            total_label="Total Cost",
            total_value=f"Rs {cost:.2f}",
            status_label=receipt.get("payment_status", "Unpaid"),
            status_ok=paid,
            footer_text=receipt.get("shop_receipt_footer") or "Thank you for your business!",
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=receipt_{job_id}.pdf"},
        )
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Repair receipt PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")
