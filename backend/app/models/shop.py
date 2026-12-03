from typing import Optional

from pydantic import BaseModel, Field

MAX_LOGO_CHARS = 400_000  # data URL, about 300 KB image


class ShopProfile(BaseModel):
    shop_name: str = "RepairStock"
    owner_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    upi_id: Optional[str] = None
    receipt_footer: Optional[str] = None
    # Stored in the database (Render's free disk is wiped on every deploy).
    logo: Optional[str] = None
    updated_at: Optional[str] = None


class ShopProfileUpdate(BaseModel):
    shop_name: str = Field(min_length=1, max_length=80)
    owner_name: Optional[str] = Field(default=None, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[str] = Field(default=None, max_length=120)
    address: Optional[str] = Field(default=None, max_length=300)
    upi_id: Optional[str] = Field(default=None, max_length=80)
    receipt_footer: Optional[str] = Field(default=None, max_length=200)
    logo: Optional[str] = Field(default=None, max_length=MAX_LOGO_CHARS)
