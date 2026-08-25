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
        today_iso = today.isoformat()
        month_start_iso = month_start.isoformat()

        def _sum_facet(result, key):
            rows = result[0][key] if result else []
            return rows[0]["total"] if rows else 0

        period_sum_facet = {
            "today": [
                {"$match": {"created_at": {"$gte": today_iso}}},
                {"$group": {"_id": None, "total": {"$sum": "$total"}}},
            ],
            "month": [
                {"$match": {"created_at": {"$gte": month_start_iso}}},
                {"$group": {"_id": None, "total": {"$sum": "$total"}}},
            ],
        }

        sales_result = await db_manager.db.sales.aggregate(
            [{"$facet": period_sum_facet}]
        ).to_list(1)

        # Also include retailer orders (approved/shipped/delivered)
        orders_result = await db_manager.db.retailer_orders.aggregate([
            {"$match": {"status": {"$in": ["Approved", "Shipped", "Delivered"]}}},
            {"$facet": period_sum_facet},
        ]).to_list(1)

        total_sales_today = _sum_facet(sales_result, "today") + _sum_facet(orders_result, "today")
        total_sales_month = _sum_facet(sales_result, "month") + _sum_facet(orders_result, "month")

        # Repair revenue is tracked separately from product Sales, so it
        # doesn't get silently merged into (or double-count against) the
        # sales figures above -- counted at completion, since that's when
        # a repair's payment_status="Paid" actually means money was received.
        # _amount/_date mirror the old Python `actual_cost or cost_estimate`
        # and `completed_at or created_at` fallbacks exactly (0/None both fall
        # back, matching Python's `or` semantics -- $ifNull alone would not
        # treat 0 as falsy).
        repairs_result = await db_manager.db.repair_jobs.aggregate([
            {"$match": {"status": "Delivered", "payment_status": "Paid"}},
            {"$addFields": {
                "_amount": {
                    "$cond": [
                        {"$and": [
                            {"$ne": ["$actual_cost", None]},
                            {"$ne": ["$actual_cost", 0]},
                        ]},
                        "$actual_cost",
                        {"$ifNull": ["$cost_estimate", 0]},
                    ]
                },
                "_date": {"$ifNull": ["$completed_at", "$created_at"]},
            }},
            {"$facet": {
                "today": [
                    {"$match": {"_date": {"$gte": today_iso}}},
                    {"$group": {"_id": None, "total": {"$sum": "$_amount"}}},
                ],
                "month": [
                    {"$match": {"_date": {"$gte": month_start_iso}}},
                    {"$group": {"_id": None, "total": {"$sum": "$_amount"}}},
                ],
            }},
        ]).to_list(1)

        total_repair_revenue_today = _sum_facet(repairs_result, "today")
        total_repair_revenue_month = _sum_facet(repairs_result, "month")

        total_customers = await db_manager.db.customers.count_documents({})
        total_products = await db_manager.db.products.count_documents({})

        low_stock_count = await db_manager.db.products.count_documents(
            {"$expr": {"$lte": ["$current_stock", "$min_stock_level"]}}
        )

        customers_due = await db_manager.db.customers.aggregate([
            {"$match": {"outstanding_balance": {"$gt": 0}}},
            {"$group": {"_id": None, "total": {"$sum": "$outstanding_balance"}}},
        ]).to_list(1)
        pending_dues = customers_due[0]["total"] if customers_due else 0

        suppliers_due = await db_manager.db.suppliers.aggregate([
            {"$match": {"outstanding_balance": {"$gt": 0}}},
            {"$group": {"_id": None, "total": {"$sum": "$outstanding_balance"}}},
        ]).to_list(1)
        pending_credits = suppliers_due[0]["total"] if suppliers_due else 0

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
