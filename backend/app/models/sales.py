from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone


class SaleItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int = Field(gt=0)
    price: float = Field(ge=0)
    total: float = Field(ge=0)


class Sale(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: Optional[str] = None
    customer_name: str
    customer_type: Literal["B2B", "B2C"] = "B2C"  # B2B for retailers, B2C for walk-in
    items: List[SaleItem]
    subtotal: float = Field(ge=0)
    discount: float = Field(ge=0, default=0.0)
    total: float = Field(ge=0)
    paid_amount: float = Field(ge=0)
    due_amount: float = Field(ge=0)
    payment_method: str  # cash, card, upi
    created_by: str
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class SaleCreate(BaseModel):
    id: Optional[str] = None
    customer_id: Optional[str] = None
    customer_name: str
    customer_type: Literal["B2B", "B2C"] = "B2C"  # B2B for retailers, B2C for walk-in
    items: List[SaleItem]
    subtotal: float = Field(ge=0)
    discount: float = Field(ge=0, default=0.0)
    total: float = Field(ge=0)
    paid_amount: float = Field(ge=0)
    due_amount: float = Field(ge=0)
    payment_method: str
