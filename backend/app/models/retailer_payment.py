from pydantic import BaseModel, Field, ConfigDict
import uuid
from datetime import datetime, timezone
from typing import Optional

class RetailerPayment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    retailer_id: str
    retailer_name: str
    amount: float
    payment_method: str
    notes: Optional[str] = None
    created_by: str
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class RetailerPaymentCreate(BaseModel):
    amount: float
    payment_method: str
    notes: Optional[str] = None
