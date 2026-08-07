from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone

class OrderItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    unit_price: float  # wholesale_price for retailers
    total: float

class RetailerOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_id: str  # Human-readable order ID (e.g., ORD-2025-001)
    retailer_id: str
    retailer_name: str
    items: List[OrderItem]
    subtotal: float
    discount: float = 0.0
    total: float
    status: str  # Pending, Approved, Rejected, Shipped, Delivered, Cancelled
    payment_status: str  # Unpaid, Partial, Paid
    paid_amount: float = 0.0
    due_amount: float
    notes: Optional[str] = None
    shipped_at: Optional[str] = None
    delivered_at: Optional[str] = None
    created_by: str  # Retailer username
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class RetailerOrderCreate(BaseModel):
    items: List[OrderItem]
    discount: float = 0.0
    notes: Optional[str] = None
