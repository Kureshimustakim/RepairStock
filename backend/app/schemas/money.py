"""Request bodies for the money routes."""
from typing import Optional

from pydantic import BaseModel, Field
from app.schemas.limits import MAX_AMOUNT


class PartyPayment(BaseModel):
    party_id: str
    amount: int = Field(gt=0, le=MAX_AMOUNT)
    mode: str
    note: str = Field(default="", max_length=200)


class ExpenseIn(BaseModel):
    category: str
    amount: int = Field(gt=0, le=MAX_AMOUNT)
    mode: str
    note: str = Field(default="", max_length=200)
    date: Optional[str] = None


class OwnerMoney(BaseModel):
    direction: str  # in = owner adds money, out = owner takes money
    mode: str
    amount: int = Field(gt=0, le=MAX_AMOUNT)
    note: str = Field(default="", max_length=200)


class TransferIn(BaseModel):
    from_mode: str  # cash -> gpay or gpay -> cash
    amount: int = Field(gt=0, le=MAX_AMOUNT)
    note: str = Field(default="", max_length=200)


class OpeningCash(BaseModel):
    cash: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    gpay: int = Field(default=0, ge=0, le=MAX_AMOUNT)
