from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import Optional
import uuid
from datetime import datetime, timezone

class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    customer_type: str = "walk_in"  # walk_in or retailer
    portal_user_id: Optional[str] = None
    total_purchases: float = 0.0
    outstanding_balance: float = 0.0
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class CustomerCreate(BaseModel):
    id: Optional[str] = None
    name: str
    phone: str
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    customer_type: str = "walk_in"
