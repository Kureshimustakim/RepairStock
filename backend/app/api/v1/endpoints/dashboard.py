from fastapi import APIRouter, Depends, HTTPException
from app.api import deps
from app.db.session import db_manager
from app.models.dashboard import DashboardStats
from app.models.user import User
from datetime import datetime, timezone
from typing import List

router = APIRouter()

@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    current_user: User = Depends(deps.get_current_user)
):
    """
    Get dashboard statistics for the current user.
    """
    try:
        if db_manager.db is None:
            raise HTTPException(status_code=503, detail="Database connection not available")

        today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        month_start = today.replace(day=1)

        all_sales = await db_manager.db.sales.find({}, {"_id": 0, "total": 1, "created_at": 1}).to_list(10000)

        # Also include retailer orders (approved/shipped/delivered)
        all_retailer_orders = await db_manager.db.retailer_orders.find(
            {"status": {"$in": ["Approved", "Shipped", "Delivered"]}},
            {"_id": 0, "total": 1, "created_at": 1}
        ).to_list(10000)

        total_sales_today = sum(
            s.get("total", 0) for s in all_sales
            if s.get("created_at") and datetime.fromisoformat(s["created_at"]) >= today
        ) + sum(
            o.get("total", 0) for o in all_retailer_orders
            if o.get("created_at") and datetime.fromisoformat(o["created_at"]) >= today
        )
        total_sales_month = sum(
            s.get("total", 0) for s in all_sales
            if s.get("created_at") and datetime.fromisoformat(s["created_at"]) >= month_start
        ) + sum(
            o.get("total", 0) for o in all_retailer_orders
            if o.get("created_at") and datetime.fromisoformat(o["created_at"]) >= month_start
        )

        # Repair revenue is tracked separately from product Sales, so it
        # doesn't get silently merged into (or double-count against) the
        # sales figures above -- counted at completion, since that's when
        # a repair's payment_status="Paid" actually means money was received.
        paid_repairs = await db_manager.db.repair_jobs.find(
            {"status": "Delivered", "payment_status": "Paid"},
            {"_id": 0, "actual_cost": 1, "cost_estimate": 1, "completed_at": 1, "created_at": 1}
        ).to_list(10000)

        def _repair_amount(r):
            return r.get("actual_cost") or r.get("cost_estimate", 0)

        def _repair_date(r):
            return r.get("completed_at") or r.get("created_at")

        total_repair_revenue_today = sum(
            _repair_amount(r) for r in paid_repairs
            if _repair_date(r) and datetime.fromisoformat(_repair_date(r)) >= today
        )
        total_repair_revenue_month = sum(
            _repair_amount(r) for r in paid_repairs
            if _repair_date(r) and datetime.fromisoformat(_repair_date(r)) >= month_start
        )

        total_customers = await db_manager.db.customers.count_documents({})
        total_products = await db_manager.db.products.count_documents({})

        products = await db_manager.db.products.find({}, {"_id": 0, "current_stock": 1, "min_stock_level": 1}).to_list(10000)
        low_stock_count = sum(
            1 for p in products
            if p.get("current_stock", 0) <= p.get("min_stock_level", 0)
        )

        customers = await db_manager.db.customers.find(
            {"outstanding_balance": {"$gt": 0}}, {"_id": 0, "outstanding_balance": 1}
        ).to_list(10000)
        pending_dues = sum(c.get("outstanding_balance", 0) for c in customers)

        suppliers = await db_manager.db.suppliers.find(
            {"outstanding_balance": {"$gt": 0}}, {"_id": 0, "outstanding_balance": 1}
        ).to_list(10000)
        pending_credits = sum(s.get("outstanding_balance", 0) for s in suppliers)

        return DashboardStats(
            total_sales_today=total_sales_today,
            total_sales_month=total_sales_month,
            total_repair_revenue_today=total_repair_revenue_today,
            total_repair_revenue_month=total_repair_revenue_month,
            total_customers=total_customers,
            total_products=total_products,
            low_stock_count=low_stock_count,
            pending_dues=pending_dues,
            pending_credits=pending_credits
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch dashboard stats: {str(e)}")



@router.get("/day-summary")
async def day_end_summary(
    current_user: User = Depends(deps.get_current_user),
):
    """Day-end summary — today's sales, collections, expenses, repairs."""
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_iso = today.isoformat()

    # Today's sales
    sales_today = await db_manager.db.sales.find(
        {"created_at": {"$gte": today_iso}},
        {"_id": 0, "total": 1, "paid_amount": 1, "due_amount": 1}
    ).to_list(1000)

    total_sales = sum(s.get("total", 0) for s in sales_today)
    total_collected_sales = sum(s.get("paid_amount", 0) for s in sales_today)
    total_credit_given = sum(s.get("due_amount", 0) for s in sales_today)

    # Today's payments received (from customers)
    payments_in = await db_manager.db.payments.find(
        {"entity_type": "customer", "created_at": {"$gte": today_iso}},
        {"_id": 0, "amount": 1}
    ).to_list(1000)
    total_payments_in = sum(p.get("amount", 0) for p in payments_in)

    # Today's payments out (to suppliers)
    payments_out = await db_manager.db.payments.find(
        {"entity_type": "supplier", "created_at": {"$gte": today_iso}},
        {"_id": 0, "amount": 1}
    ).to_list(1000)
    total_payments_out = sum(p.get("amount", 0) for p in payments_out)

    # Today's business expenses (rent, electricity, ...)
    expenses_today = await db_manager.db.payments.find(
        {"entity_type": "expense", "created_at": {"$gte": today_iso}},
        {"_id": 0, "amount": 1}
    ).to_list(1000)
    total_expenses = sum(p.get("amount", 0) for p in expenses_today)

    # Today's purchases
    purchases_today = await db_manager.db.purchases.find(
        {"created_at": {"$gte": today_iso}},
        {"_id": 0, "total": 1, "paid_amount": 1}
    ).to_list(1000)
    total_purchases = sum(p.get("total", 0) for p in purchases_today)

    # Today's repairs
    repairs_today = await db_manager.db.repair_jobs.find(
        {"created_at": {"$gte": today_iso}},
        {"_id": 0, "status": 1, "actual_cost": 1, "cost_estimate": 1}
    ).to_list(1000)
    repairs_count = len(repairs_today)
    repairs_completed = len([r for r in repairs_today if r.get("status") == "Delivered"])

    # Stock in hand -- what today's remaining inventory cost to acquire.
    products = await db_manager.db.products.find(
        {}, {"_id": 0, "current_stock": 1, "cost_price": 1}
    ).to_list(10000)
    stock_in_hand = sum(p.get("current_stock", 0) * p.get("cost_price", 0) for p in products)

    # Cash in hand -- every cash movement (sale-time collection, purchase-time
    # payment, repair delivery payment, and manual Payments-page entries) is
    # recorded exactly once as a Payment doc, so summing that collection is
    # the single source of truth. Sale.paid_amount is NOT added separately --
    # every paid sale already has a matching auto-created Payment record
    # (see sales.py's create_sale), so adding both would double-count it.
    cash_in_hand = total_payments_in - total_payments_out - total_expenses

    return {
        "date": today_iso[:10],
        "sales": {
            "count": len(sales_today),
            "total": total_sales,
            "collected": total_collected_sales,
            "credit_given": total_credit_given,
        },
        "collections": {
            "from_customers": total_payments_in,
            "to_suppliers": total_payments_out,
            "expenses": total_expenses,
        },
        "purchases": {
            "count": len(purchases_today),
            "total": total_purchases,
        },
        "repairs": {
            "new": repairs_count,
            "completed": repairs_completed,
        },
        "cash_in_hand_estimate": cash_in_hand,
        "stock_in_hand": stock_in_hand,
    }
