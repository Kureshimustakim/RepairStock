from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timezone


class ShopProfile(BaseModel):
    shop_name: str = "RepairStock"
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    upi_id: Optional[str] = None
    receipt_footer: Optional[str] = None
    business_hours: Optional[str] = None
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class ShopProfileUpdate(BaseModel):
    shop_name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    upi_id: Optional[str] = None
    receipt_footer: Optional[str] = None
    business_hours: Optional[str] = None
