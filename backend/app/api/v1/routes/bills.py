"""HTTP routes for bills. The rules live in app/services/bills.py."""
from fastapi import APIRouter, Depends, Query

from app.api import deps
from app.db.session import db_manager
from app.schemas.bills import PurchaseIn, SaleIn
from app.services import bills as service


sales_router = APIRouter(dependencies=[Depends(deps.get_owner)])


purchases_router = APIRouter(dependencies=[Depends(deps.get_owner)])


@sales_router.post("")
async def create_sale(body: SaleIn):
    return await service.create_sale(db_manager.db, body=body)


@sales_router.get("")
async def list_sales(retailer_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = "",
                     skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000)):
    return await service.list_sales(db_manager.db, retailer_id=retailer_id, q=q, date_from=date_from, date_to=date_to, status=status, skip=skip, limit=limit)


@sales_router.get("/totals")
async def sales_totals(retailer_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = ""):
    return await service.bill_totals(db_manager.db.sales, service.bill_query("retailer_id", "retailer_name", retailer_id, q, date_from, date_to, status))


@sales_router.get("/{sale_id}")
async def get_sale(sale_id: str):
    return await service.sale_with_balance(db_manager.db, sale_id)


@sales_router.post("/{sale_id}/cancel")
async def cancel_sale(sale_id: str):
    return await service.cancel_sale(db_manager.db, sale_id=sale_id)


@purchases_router.post("")
async def create_purchase(body: PurchaseIn):
    return await service.create_purchase(db_manager.db, body=body)


@purchases_router.get("")
async def list_purchases(supplier_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = "",
                         skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000)):
    return await service.list_purchases(db_manager.db, supplier_id=supplier_id, q=q, date_from=date_from, date_to=date_to, status=status, skip=skip, limit=limit)


@purchases_router.get("/totals")
async def purchases_totals(supplier_id: str = "", q: str = "", date_from: str = "", date_to: str = "", status: str = ""):
    return await service.bill_totals(db_manager.db.purchases, service.bill_query("supplier_id", "supplier_name", supplier_id, q, date_from, date_to, status))


@purchases_router.get("/{purchase_id}")
async def get_purchase(purchase_id: str):
    return await service.get_purchase(db_manager.db, purchase_id=purchase_id)


@purchases_router.post("/{purchase_id}/cancel")
async def cancel_purchase(purchase_id: str):
    return await service.cancel_purchase(db_manager.db, purchase_id=purchase_id)
