from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from app.api import deps
from app.db.session import db_manager
from app.models.user import User
from app.services.sms import send_overdue_reminder_message

router = APIRouter()


class OverdueReminderRequest(BaseModel):
    days_overdue: int = 7
    channel: Optional[str] = None
    limit: int = 200


def parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        normalized = value.replace("Z", "+00:00") if value.endswith("Z") else value
        return datetime.fromisoformat(normalized)
    except Exception:
        return None


@router.post("/overdue-reminders")
async def send_overdue_reminders(
    payload: OverdueReminderRequest,
    current_user: User = Depends(deps.get_admin_user),
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    days_overdue = max(payload.days_overdue, 0)
    cutoff = datetime.now(timezone.utc) - timedelta(days=days_overdue)
    customers = await db_manager.db.customers.find(
        {"outstanding_balance": {"$gt": 0}}, {"_id": 0}
    ).to_list(payload.limit)

    retailers = await db_manager.db.users.find(
        {"role": "retailer", "phone": {"$ne": None}}, {"_id": 0}
    ).to_list(payload.limit)

    retailer_orders = await db_manager.db.retailer_orders.find(
        {"due_amount": {"$gt": 0}},
        {"_id": 0, "retailer_id": 1, "due_amount": 1, "created_at": 1},
    ).to_list(10000)

    retailer_summary = {}
    for order in retailer_orders:
        retailer_id = order.get("retailer_id")
        if not retailer_id:
            continue
        created_at = order.get("created_at")
        entry = retailer_summary.setdefault(
            retailer_id, {"balance": 0.0, "last_order": None}
        )
        entry["balance"] += order.get("due_amount", 0.0)
        if created_at:
            last = parse_iso_dt(entry["last_order"]) if entry["last_order"] else None
            current = parse_iso_dt(created_at)
            if current and (last is None or current > last):
                entry["last_order"] = created_at

    sent = 0
    failed = 0
    skipped = 0

    for customer in customers:
        phone = customer.get("phone")
        if not phone:
            skipped += 1
            continue

        last_sale = await db_manager.db.sales.find_one(
            {"customer_id": customer.get("id")}, sort=[("created_at", -1)]
        )
        last_sale_dt = parse_iso_dt(last_sale.get("created_at") if last_sale else None)
        if not last_sale_dt or last_sale_dt > cutoff:
            skipped += 1
            continue

        ok = send_overdue_reminder_message(
            phone,
            customer.get("name", "Customer"),
            customer.get("outstanding_balance", 0.0),
            days_overdue,
            channel=payload.channel,
        )
        if ok:
            sent += 1
        else:
            failed += 1

    retailer_sent = 0
    retailer_failed = 0
    retailer_skipped = 0

    for retailer in retailers:
        phone = retailer.get("phone")
        if not phone:
            retailer_skipped += 1
            continue
        summary = retailer_summary.get(retailer.get("id"))
        if not summary or summary.get("balance", 0.0) <= 0:
            retailer_skipped += 1
            continue
        last_order_dt = parse_iso_dt(summary.get("last_order"))
        if not last_order_dt or last_order_dt > cutoff:
            retailer_skipped += 1
            continue

        ok = send_overdue_reminder_message(
            phone,
            retailer.get("full_name", "Retailer"),
            summary.get("balance", 0.0),
            days_overdue,
            channel=payload.channel,
        )
        if ok:
            retailer_sent += 1
        else:
            retailer_failed += 1

    return {
        "sent": sent,
        "failed": failed,
        "skipped": skipped,
        "retailer_sent": retailer_sent,
        "retailer_failed": retailer_failed,
        "retailer_skipped": retailer_skipped,
        "days_overdue": days_overdue,
        "total_customers": len(customers),
        "total_retailers": len(retailers),
    }
