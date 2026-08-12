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
    cost_price: float  # Purchase cost from supplier
    retail_price: float  # Price for walk-in/B2C customers
    wholesale_price: Optional[float] = None  # Price for retailers (B2B)
    quality: Optional[str] = None  # Original, OEM, AAA, Aftermarket, etc.
    image_url: Optional[str] = None  # URL or path to product image
    current_stock: int
    min_stock_level: int
    supplier_id: Optional[str] = None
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
    cost_price: float
    retail_price: float
    wholesale_price: Optional[float] = None
    quality: Optional[str] = None
    image_url: Optional[str] = None
    current_stock: int
    min_stock_level: int
    supplier_id: Optional[str] = None
