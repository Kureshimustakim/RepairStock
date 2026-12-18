"""Request bodies for the damaged routes."""
from typing import Optional

from pydantic import BaseModel, Field
from app.schemas.limits import MAX_QTY


class DamagedIn(BaseModel):
    stock_id: str
    qty: int = Field(default=1, gt=0, le=MAX_QTY)
    reason: str = Field(default="", max_length=200)
    state: str = "loss"  # loss or waiting
    supplier_id: Optional[str] = None
    note: str = Field(default="", max_length=200)
