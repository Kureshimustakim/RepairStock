from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Request
from app.api import deps
from app.db.session import db_manager
from app.core import security
from app.models.repair import RepairJob, RepairJobCreate, RepairJobUpdate
from app.models.payment import Payment
from app.models.user import User
from app.services.sms import send_repair_status_sms
import logging

# rate limiting for public tracking (prevent brute force)
_public_tracking_attempts = {}
_PUBLIC_TRACKING_WINDOW = 60 * 60  # 1 hour
_PUBLIC_TRACKING_LIMIT = 20


router = APIRouter()
logger = logging.getLogger(__name__)

async def generate_job_id() -> str:
    """Generate human-readable job ID (e.g., REP-2025-001)"""
    year = datetime.now(timezone.utc).year
    # Get count of jobs this year
    if db_manager.db is not None:
        count = await db_manager.db.repair_jobs.count_documents({
            "job_id": {"$regex": f"^REP-{year}-"}
        })
    else:
        count = 0
    return f"REP-{year}-{count + 1:03d}"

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
    repair_dict["job_id"] = job_id
    repair_dict["status"] = "Pending"
    repair_dict["created_by"] = current_user.username

    # Deduct inventory for parts used
    if repair_input.parts_used:
        for part in repair_input.parts_used:
            await db_manager.db.products.update_one(
                {"id": part.product_id},
                {"$inc": {"current_stock": -part.quantity}}
            )

    repair_obj = RepairJob(**repair_dict)
    doc = repair_obj.model_dump()
    await db_manager.db.repair_jobs.insert_one(doc)

    logger.info(f"Repair job created: {job_id} by {current_user.username}")
    return repair_obj

@router.get("/", response_model=List[RepairJob])
async def get_repair_jobs(
    status_filter: Optional[str] = None,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    query = {}
    if status_filter:
        query["status"] = status_filter
    
    jobs = await db_manager.db.repair_jobs.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return jobs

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
    
    if repair_update.status:
        update_dict["status"] = repair_update.status
        # Send SMS if status changed to Ready for Pickup or Completed
        if repair_update.status in ["Ready for Pickup", "Completed"] and old_status != repair_update.status:
            try:
                send_repair_status_sms(
                    phone_number=job.get("customer_phone", ""),
                    job_id=job_id,
                    status=repair_update.status,
                    device_model=job.get("device_model")
                )
            except Exception as e:
                logger.error(f"Failed to send SMS for job {job_id}: {e}")
        
        if repair_update.status == "Completed" and not job.get("completed_at"):
            update_dict["completed_at"] = datetime.now(timezone.utc).isoformat()
    
    if repair_update.actual_cost is not None:
        update_dict["actual_cost"] = repair_update.actual_cost

    if repair_update.notes is not None:
        update_dict["notes"] = repair_update.notes

    if repair_update.parts_used is not None:
        update_dict["parts_used"] = [p.model_dump() for p in repair_update.parts_used]

    # Handle payment status change — record payment when marked Paid
    if repair_update.payment_status and repair_update.payment_status != job.get("payment_status"):
        update_dict["payment_status"] = repair_update.payment_status
        if repair_update.payment_status == "Paid":
            customer_id = job.get("customer_id")
            amount = (
                repair_update.actual_cost
                or job.get("actual_cost")
                or job.get("cost_estimate", 0)
            )
            payment_dict = {
                "entity_type": "customer",
                "entity_id": customer_id or job_id,
                "entity_name": job.get("customer_name", ""),
                "amount": amount,
                "payment_method": "Repair",
                "notes": f"Payment for repair job {job_id}",
                "created_by": current_user.username,
            }
            payment_obj = Payment(**payment_dict)
            await db_manager.db.payments.insert_one(payment_obj.model_dump())
            # Update customer outstanding balance if linked
            if customer_id:
                await db_manager.db.customers.update_one(
                    {"id": customer_id},
                    {"$inc": {"outstanding_balance": -amount}}
                )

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
    now_ts = datetime.now(timezone.utc).timestamp()

    attempts = _public_tracking_attempts.get(client_ip, [])
    attempts = [ts for ts in attempts if now_ts - ts < _PUBLIC_TRACKING_WINDOW]
    if len(attempts) >= _PUBLIC_TRACKING_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many tracking attempts from this IP. Please try again later.",
        )

    attempts.append(now_ts)
    _public_tracking_attempts[client_ip] = attempts
    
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
