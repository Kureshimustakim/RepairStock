"""Request bodies for the repairs routes."""
from typing import Optional

from pydantic import BaseModel, Field
from app.schemas.limits import MAX_AMOUNT, MAX_QTY


class RepairIn(BaseModel):
    customer_type: str = "direct"  # direct or retailer
    retailer_id: Optional[str] = None
    customer_name: str = Field(default="", max_length=100)
    customer_phone: str = Field(default="", max_length=20)
    phone_model: str = Field(min_length=1, max_length=80)
    problem: str = Field(min_length=1, max_length=300)
    password: str = Field(default="", max_length=60)
    estimate: int = Field(default=0, ge=0, le=MAX_AMOUNT)


class RepairUpdate(BaseModel):
    status: Optional[str] = None  # received, in_repair, ready
    note: Optional[str] = Field(default=None, max_length=300)
    estimate: Optional[int] = Field(default=None, ge=0, le=MAX_AMOUNT)
    problem: Optional[str] = Field(default=None, max_length=300)


class PartIn(BaseModel):
    stock_id: str
    qty: int = Field(default=1, gt=0, le=MAX_QTY)


class DeliverIn(BaseModel):
    final_amount: Optional[int] = Field(default=None, ge=0, le=MAX_AMOUNT)  # empty: the suggested amount
    paid_now: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    mode: str = "cash"
