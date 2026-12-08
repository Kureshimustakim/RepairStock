"""HTTP routes for reports. The rules live in app/services/reports.py."""
from fastapi import APIRouter, Depends

from app.api import deps
from app.db.session import db_manager
from app.services import reports as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.get("/home")
async def home():
    return await service.home(db_manager.db)


@router.get("/stock-value")
async def stock_value():
    return await service.stock_value(db_manager.db)


@router.get("/loss")
async def loss_report(date_from: str = "", date_to: str = ""):
    return await service.loss_report(db_manager.db, date_from=date_from, date_to=date_to)


@router.get("/expenses")
async def expenses_report(date_from: str = "", date_to: str = ""):
    return await service.expenses_report(db_manager.db, date_from=date_from, date_to=date_to)


@router.get("/outstanding")
async def outstanding():
    return await service.outstanding(db_manager.db)


@router.get("/low-stock")
async def low_stock():
    return await service.low_stock(db_manager.db)
