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

        total_sales_today = sum(
            s.get("total", 0) for s in all_sales
            if s.get("created_at") and datetime.fromisoformat(s["created_at"]) >= today
        )
        total_sales_month = sum(
            s.get("total", 0) for s in all_sales
            if s.get("created_at") and datetime.fromisoformat(s["created_at"]) >= month_start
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