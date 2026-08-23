from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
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
    credit_limit: Optional[float] = Field(default=None, ge=0)
    total_purchases: float = 0.0
    outstanding_balance: float = 0.0
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_to_none(cls, v):
        # Forms submit "" for "no email", but EmailStr only accepts a real
        # address or None — without this, saving a customer with a blank
        # email field fails validation (422).
        return v or None

class CustomerCreate(BaseModel):
    id: Optional[str] = None
    name: str
    phone: str
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    customer_type: str = "walk_in"
    credit_limit: Optional[float] = Field(default=None, ge=0)

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_to_none(cls, v):
        return v or None
