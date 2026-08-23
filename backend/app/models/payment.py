from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
import uuid
from datetime import datetime, timezone

class Payment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    entity_type: str  # customer or supplier
    entity_id: str
    entity_name: str
    amount: float = Field(gt=0)
    payment_method: str
    notes: Optional[str] = None
    created_by: str
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class PaymentCreate(BaseModel):
    id: Optional[str] = None
    entity_type: str
    entity_id: str
    entity_name: str
    amount: float = Field(gt=0)
    payment_method: str
    notes: Optional[str] = None

class PaymentUpdate(BaseModel):
    amount: float = Field(gt=0)
