from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
from typing import Optional
import uuid
from datetime import datetime, timezone

class Supplier(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    total_supplied: float = 0.0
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
        return v or None

class SupplierCreate(BaseModel):
    id: Optional[str] = None
    name: str
    phone: str
    email: Optional[EmailStr] = None
    address: Optional[str] = None

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_to_none(cls, v):
        return v or None
