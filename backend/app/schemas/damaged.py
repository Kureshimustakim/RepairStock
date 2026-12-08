"""Request bodies for the damaged routes."""
from typing import Optional

from pydantic import BaseModel, Field


class DamagedIn(BaseModel):
    stock_id: str
    qty: int = Field(default=1, gt=0)
    reason: str = Field(default="", max_length=200)
    state: str = "loss"  # loss or waiting
    supplier_id: Optional[str] = None
    note: str = Field(default="", max_length=200)
