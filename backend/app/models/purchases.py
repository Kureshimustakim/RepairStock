from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone

class PurchaseItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int = Field(gt=0)
    price: float = Field(ge=0)
    total: float = Field(ge=0)
    brand: Optional[str] = None  # e.g. "Mercury", "FLYCDI" -- which maker this batch came from

class Purchase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    supplier_id: str
    supplier_name: str
    items: List[PurchaseItem]
    subtotal: float = Field(ge=0)
    total: float = Field(ge=0)
    paid_amount: float = Field(ge=0)
    due_amount: float = Field(ge=0)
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
    subtotal: float = Field(ge=0)
    total: float = Field(ge=0)
    paid_amount: float = Field(ge=0)
    due_amount: float = Field(ge=0)
    payment_method: str
    invoice_number: Optional[str] = None
    due_date: Optional[str] = None
