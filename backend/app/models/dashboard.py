from pydantic import BaseModel

class DashboardStats(BaseModel):
    total_sales_today: float
    total_sales_month: float
    total_repair_revenue_today: float
    total_repair_revenue_month: float
    total_customers: int
    total_products: int
    low_stock_count: int
    pending_dues: float
    pending_credits: float
