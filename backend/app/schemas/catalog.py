"""Request bodies for the catalog routes."""
from typing import Optional

from pydantic import BaseModel, Field


class CategoryIn(BaseModel):
    label: str = Field(min_length=1, max_length=40)
    has_mark: bool = False
    has_quality: bool = False


class CategoryUpdate(BaseModel):
    label: Optional[str] = Field(default=None, min_length=1, max_length=40)
    has_mark: Optional[bool] = None
    has_quality: Optional[bool] = None


class ModelIn(BaseModel):
    company: str = Field(min_length=1, max_length=40)
    model: str = Field(min_length=1, max_length=60)


class StockIn(BaseModel):
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    mark: str = ""
    quality: str = ""
    low_limit: int = Field(default=0, ge=0)
    count: int = Field(default=0, ge=0)
    unit_cost: int = Field(default=0, ge=0)  # paise per piece, for the opening count


class StockUpdate(BaseModel):
    low_limit: int = Field(ge=0)


class StockDetails(BaseModel):
    """Fix a part's name: company, model, mark, quality (the category stays)."""
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    mark: str = Field(default="", max_length=40)
    quality: str = Field(default="", max_length=40)


class StockAdjust(BaseModel):
    qty: int  # + adds, - removes (count correction)
    unit_cost: int = Field(default=0, ge=0)
    note: str = Field(default="", max_length=200)


class PriceSide(BaseModel):
    part: int = Field(default=0, ge=0)
    fitting: int = Field(default=0, ge=0)


class PriceIn(BaseModel):
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    quality: str = ""
    retailer: PriceSide = PriceSide()
    direct: PriceSide = PriceSide()
