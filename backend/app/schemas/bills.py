"""Request bodies for the bills routes."""
from typing import List

from pydantic import BaseModel, Field
from app.schemas.limits import MAX_AMOUNT, MAX_QTY


class SaleLine(BaseModel):
    stock_id: str
    qty: int = Field(gt=0, le=MAX_QTY)
    rate: int = Field(ge=0, le=MAX_AMOUNT)  # paise per piece


class SaleIn(BaseModel):
    retailer_id: str
    lines: List[SaleLine] = Field(min_length=1)
    paid_now: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    mode: str = "cash"
    note: str = Field(default="", max_length=200)


class PurchaseLine(BaseModel):
    stock_id: str
    qty: int = Field(gt=0, le=MAX_QTY)
    cost: int = Field(ge=0, le=MAX_AMOUNT)  # paise per piece


class PurchaseIn(BaseModel):
    supplier_id: str
    lines: List[PurchaseLine] = Field(min_length=1)
    paid_now: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    mode: str = "cash"
    bill_ref: str = Field(default="", max_length=50)  # supplier's own bill number
    note: str = Field(default="", max_length=200)
