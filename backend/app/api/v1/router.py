from fastapi import APIRouter

from app.api.v1.routes import (
    app_update, auth, bills, catalog, damaged, data, documents, money, parties, repairs, reports, shop,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(app_update.router, prefix="/app", tags=["App updates"])
api_router.include_router(shop.router, prefix="/shop", tags=["Shop"])
api_router.include_router(catalog.router, prefix="/catalog", tags=["Stock and prices"])
api_router.include_router(parties.retailers_router, prefix="/retailers", tags=["Retailers"])
api_router.include_router(parties.suppliers_router, prefix="/suppliers", tags=["Suppliers"])
api_router.include_router(bills.sales_router, prefix="/sales", tags=["Sales"])
api_router.include_router(bills.purchases_router, prefix="/purchases", tags=["Purchases"])
api_router.include_router(money.router, prefix="/payments", tags=["Money"])
api_router.include_router(repairs.router, prefix="/repairs", tags=["Repairs"])
api_router.include_router(damaged.router, prefix="/damaged", tags=["Damaged parts"])
api_router.include_router(reports.router, prefix="/reports", tags=["Reports"])
api_router.include_router(data.router, prefix="/data", tags=["Import and export"])
api_router.include_router(documents.router, prefix="/documents", tags=["Slips and receipts"])
