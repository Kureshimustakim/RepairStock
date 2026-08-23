from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
import uuid
from datetime import datetime, timezone

class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: str
    sku: str
    description: Optional[str] = None
    cost_price: float = Field(ge=0)  # Purchase cost from supplier
    retail_price: float = Field(ge=0)  # Price for walk-in/B2C customers
    wholesale_price: Optional[float] = Field(default=None, ge=0)  # Price for retailers (B2B)
    quality: Optional[str] = None  # Original, OEM, AAA, Aftermarket, etc.
    image_url: Optional[str] = None  # URL or path to product image
    current_stock: int = Field(ge=0)
    min_stock_level: int = Field(ge=0)
    supplier_id: Optional[str] = None
    serial_number: Optional[str] = None
    imei: Optional[str] = None
    barcode: Optional[str] = None
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

class ProductCreate(BaseModel):
    id: Optional[str] = None
    name: str
    category: str
    sku: str
    description: Optional[str] = None
    cost_price: float = Field(ge=0)
    retail_price: float = Field(ge=0)
    wholesale_price: Optional[float] = Field(default=None, ge=0)
    quality: Optional[str] = None
    image_url: Optional[str] = None
    current_stock: int = Field(ge=0)
    min_stock_level: int = Field(ge=0)
    supplier_id: Optional[str] = None
    serial_number: Optional[str] = None
    imei: Optional[str] = None
    barcode: Optional[str] = None
