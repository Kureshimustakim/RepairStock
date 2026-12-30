"""HTTP routes for catalog. The rules live in app/services/catalog.py."""
from fastapi import APIRouter, Depends, Query

from app.api import deps
from app.db.session import db_manager
from app.schemas.catalog import StockDetails, CategoryIn, CategoryUpdate, ModelIn, PartsIn, PriceIn, StockAdjust, StockIn, StockUpdate
from app.services import catalog as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.get("/meta")
async def meta():
    return await service.meta(db_manager.db)


@router.get("/categories")
async def list_categories():
    return await service.list_categories(db_manager.db)


@router.post("/categories")
async def add_category(body: CategoryIn):
    return await service.add_category(db_manager.db, body=body)


@router.put("/categories/{key}")
async def update_category(key: str, body: CategoryUpdate):
    return await service.update_category(db_manager.db, key=key, body=body)


@router.delete("/categories/{key}")
async def delete_category(key: str):
    return await service.delete_category(db_manager.db, key=key)


@router.get("/models")
async def list_models(q: str = "", company: str = ""):
    return await service.list_models(db_manager.db, q=q, company=company)


@router.post("/models")
async def add_model(body: ModelIn):
    return await service.add_model(db_manager.db, body=body)


@router.get("/stock")
async def list_stock(
    q: str = "",
    model: str = "",
    part_type: str = "",
    low: bool = False,
    in_stock: bool = False,
    company: str = "",
    price_for_type: str = Query("", alias="price_for"),  # direct or retailer: add each row's price
    page: deps.Page = Depends(deps.paging(500, 2000)),
):
    return await service.list_stock(db_manager.db, q=q, model=model, part_type=part_type, low=low, in_stock=in_stock, company=company, price_for_type=price_for_type, skip=page.skip, limit=page.limit)


@router.post("/stock")
async def add_stock(body: StockIn):
    return await service.add_stock(db_manager.db, body=body)


@router.post("/stock/many")
async def add_parts(body: PartsIn):
    return await service.add_parts(db_manager.db, body=body)


@router.get("/stock/{stock_id}")
async def get_stock(stock_id: str):
    return await service.get_stock(db_manager.db, stock_id=stock_id)


@router.put("/stock/{stock_id}")
async def update_stock(stock_id: str, body: StockUpdate):
    return await service.update_stock(db_manager.db, stock_id=stock_id, body=body)


@router.put("/stock/{stock_id}/details")
async def edit_stock_details(stock_id: str, body: StockDetails):
    return await service.edit_stock_details(db_manager.db, stock_id=stock_id, body=body)


@router.post("/stock/{stock_id}/adjust")
async def adjust_stock(stock_id: str, body: StockAdjust):
    return await service.adjust_stock(db_manager.db, stock_id=stock_id, body=body)


@router.get("/stock/{stock_id}/history")
async def stock_history(stock_id: str, limit: int = Query(200, ge=1, le=1000)):
    return await service.stock_history(db_manager.db, stock_id=stock_id, limit=limit)


@router.get("/stock/{stock_id}/price-entry")
async def stock_price_entry(stock_id: str):
    return await service.stock_price_entry(db_manager.db, stock_id=stock_id)


@router.get("/stock/{stock_id}/price")
async def stock_price(stock_id: str, customer_type: str = "retailer"):
    return await service.stock_price(db_manager.db, stock_id=stock_id, customer_type=customer_type)


@router.get("/prices")
async def list_prices(q: str = "", part_type: str = ""):
    return await service.list_prices(db_manager.db, q=q, part_type=part_type)


@router.get("/prices/lookup")
async def lookup_price(company: str = "", model_name: str = "", part_type: str = "", quality: str = ""):
    return await service.lookup_price(db_manager.db, company=company, model_name=model_name, part_type=part_type, quality=quality)


@router.put("/prices")
async def save_price(body: PriceIn):
    return await service.save_price(db_manager.db, body=body)


@router.delete("/prices/{price_id}")
async def delete_price(price_id: str):
    return await service.delete_price(db_manager.db, price_id=price_id)
