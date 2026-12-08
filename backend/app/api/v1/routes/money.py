"""HTTP routes for money. The rules live in app/services/money.py."""
from fastapi import APIRouter, Depends, Query

from app.api import deps
from app.db.session import db_manager
from app.schemas.money import PartyPayment, ExpenseIn, OwnerMoney, TransferIn, OpeningCash
from app.services import money as service


router = APIRouter(dependencies=[Depends(deps.get_owner)])


@router.post("/receive")
async def receive_from_retailer(body: PartyPayment):
    return await service.receive_from_retailer(db_manager.db, body=body)


@router.post("/pay-supplier")
async def pay_supplier(body: PartyPayment):
    return await service.pay_supplier(db_manager.db, body=body)


@router.post("/expense")
async def add_expense(body: ExpenseIn):
    return await service.add_expense(db_manager.db, body=body)


@router.post("/owner")
async def owner_money(body: OwnerMoney):
    return await service.owner_money(db_manager.db, body=body)


@router.post("/transfer")
async def transfer(body: TransferIn):
    return await service.transfer(db_manager.db, body=body)


@router.get("/balances")
async def current_balances():
    return await service.current_balances(db_manager.db)


@router.post("/{payment_id}/cancel")
async def cancel_payment(payment_id: str):
    return await service.cancel_payment(db_manager.db, payment_id=payment_id)


@router.get("/opening")
async def get_opening():
    return await service.get_opening(db_manager.db)


@router.put("/opening")
async def set_opening(body: OpeningCash):
    return await service.set_opening(db_manager.db, body=body)


@router.get("")
async def list_payments(
    date_from: str = "",
    date_to: str = "",
    mode: str = "",
    purpose: str = "",
    category: str = "",
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=2000),
):
    return await service.list_payments(db_manager.db, date_from=date_from, date_to=date_to, mode=mode, purpose=purpose, category=category, skip=skip, limit=limit)


@router.get("/summary")
async def money_summary(date_from: str = "", date_to: str = ""):
    return await service.money_summary(db_manager.db, date_from=date_from, date_to=date_to)
