from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone

class PurchaseItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    price: float
    total: float

class Purchase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    supplier_id: str
    supplier_name: str
    items: List[PurchaseItem]
    subtotal: float
    total: float
    paid_amount: float
    due_amount: float
    payment_method: str
    reference_number: Optional[str] = None
    invoice_number: Optional[str] = None
    due_date: Optional[str] = None
    created_by: str
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class PurchaseCreate(BaseModel):
    id: Optional[str] = None
    supplier_id: str
    supplier_name: str
    items: List[PurchaseItem]
    subtotal: float
    total: float
    paid_amount: float
    due_amount: float
    payment_method: str
    invoice_number: Optional[str] = None
    due_date: Optional[str] = None
