from typing import List
from fastapi import APIRouter, Depends
from app.api import deps
from app.api.v1.endpoints import (
    auth,
    users,
    products,
    customers,
    suppliers,
    sales,
    purchases,
    payments,
    repair,
    orders,
    reports,
    upload,
    notifications,
    dashboard,
)
from app.models.product import Product
from app.models.orders import RetailerOrder, RetailerOrderCreate, RMA
from app.models.retailer_payment import RetailerPayment, RetailerPaymentCreate
from app.models.user import User

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(products.router, prefix="/products", tags=["Products"])
api_router.include_router(customers.router, prefix="/customers", tags=["Customers"])
api_router.include_router(suppliers.router, prefix="/suppliers", tags=["Suppliers"])
api_router.include_router(sales.router, prefix="/sales", tags=["Sales"])
api_router.include_router(purchases.router, prefix="/purchases", tags=["Purchases"])
api_router.include_router(payments.router, prefix="/payments", tags=["Payments"])
# repair-jobs route in server.py was /repair-jobs.
api_router.include_router(repair.router, prefix="/repair-jobs", tags=["Repair Jobs"])
# public tracking was /public/repair-tracking.
# Inside repair.py I defined it as /public/tracking at router level.
# If I include it with /repair-jobs prefix, it becomes /repair-jobs/public/tracking.
# server.py had it at root level /api/public/repair-tracking.
# I should maybe keep it separate or adjust prefix.
# For now, it will be /api/v1/repair-jobs/public/tracking (slightly different but cleaner).
# Or I can mount it separately?
# Actually, let's keep it under repair-jobs for now.

# orders.py handles both /retailer/orders and /rmas and /orders/status
# In orders.py:
# @router.post("/") -> /retailer/orders (Wait, server.py had /retailer/orders)
# In my orders.py I defined @router.post("/") which means /api/v1/orders/
# This changes the API path significantly.
# server.py had:
# /retailer/orders
# /orders/{id}/status
# /rmas
#
# I should splits orders.py into specific routers if I want to strictly preserve paths, OR just group them under logical resources.
# Grouping under /retailer-orders might be better.
api_router.include_router(orders.router, prefix="/orders", tags=["Orders"])
# NOTE: My orders.py merged retailer orders and RMAs.
# paths in orders.py:
# / -> POST create retailer order (so /api/v1/orders/)
# / -> GET retailer orders
# /{id} -> GET retailer order
# /credit/balance -> GET credit balance (so /api/v1/orders/credit/balance)
# /{id}/status -> PUT status
# /rmas -> POST create RMA (so /api/v1/orders/rmas)
# /rmas -> GET RMAs (so /api/v1/orders/rmas)
# /rmas/{id}/status -> PUT RMA status
#
# This seems reasonable: /api/v1/orders/rmas
# server.py had /api/rmas.
# Changing to /api/v1/orders/rmas is a breaking change for frontend but part of redesign.
# I will proceed with this new structure but need to update frontend later.

api_router.include_router(reports.router, prefix="/reports", tags=["Reports"])
api_router.include_router(upload.router, prefix="/upload", tags=["Upload"])
api_router.include_router(
    notifications.router, prefix="/notifications", tags=["Notifications"]
)

# Legacy/compatibility routes (frontend still calling /v1/retailer/* and /v1/rmas)

@api_router.get("/retailer/products", response_model=List[Product])
async def retailer_products_alias(
    current_user: User = Depends(deps.get_retailer_user)
):
    return await products.get_retailer_products(current_user)

@api_router.get("/retailer/orders", response_model=List[RetailerOrder])
async def retailer_orders_alias(
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.get_retailer_orders(current_user)

@api_router.post("/retailer/orders", response_model=RetailerOrder)
async def retailer_orders_create_alias(
    order_input: RetailerOrderCreate,
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.create_retailer_order(order_input, current_user)

@api_router.get("/retailer/credit-balance")
async def retailer_credit_balance_alias(
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.get_retailer_credit_balance(current_user)

@api_router.post("/rmas", response_model=RMA)
async def create_rma_alias(
    rma_input: orders.RMACreate,
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.create_rma(rma_input, current_user)

@api_router.get("/rmas", response_model=List[RMA])
async def get_rmas_alias(
    current_user: User = Depends(deps.get_current_user)
):
    return await orders.get_rmas(current_user)

@api_router.put("/rmas/{rma_id}/status")
async def update_rma_status_alias(
    rma_id: str,
    status: str,
    return_to_supplier: bool = False,
    supplier_id: str | None = None,
    refund_amount: float | None = None,
    current_user: User = Depends(deps.get_admin_user),
):
    return await orders.update_rma_status(
        rma_id,
        status,
        return_to_supplier=return_to_supplier,
        supplier_id=supplier_id,
        refund_amount=refund_amount,
        current_user=current_user,
    )

@api_router.get("/retailer/ledger")
async def retailer_ledger_alias(
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.get_retailer_ledger(current_user)

@api_router.post("/retailer/payments", response_model=RetailerPayment)
async def retailer_payments_alias(
    payment_input: RetailerPaymentCreate,
    current_user: User = Depends(deps.get_retailer_user)
):
    return await orders.create_retailer_payment(payment_input, current_user)
