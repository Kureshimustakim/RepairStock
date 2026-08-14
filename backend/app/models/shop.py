from pydantic import BaseModel, Field
from datetime import datetime, timezone


class ShopProfile(BaseModel):
    shop_name: str = "RepairStock"
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class ShopProfileUpdate(BaseModel):
    shop_name: str
