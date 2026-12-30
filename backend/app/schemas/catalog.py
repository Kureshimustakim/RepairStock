"""Request bodies for the catalog routes."""
from typing import List, Optional

from pydantic import BaseModel, Field
from app.schemas.limits import MAX_AMOUNT, MAX_QTY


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
    low_limit: int = Field(default=0, ge=0, le=MAX_QTY)
    count: int = Field(default=0, ge=0, le=MAX_QTY)
    unit_cost: int = Field(default=0, ge=0, le=MAX_AMOUNT)  # paise per piece, for the opening count


class StockUpdate(BaseModel):
    low_limit: int = Field(ge=0, le=MAX_QTY)


class StockDetails(BaseModel):
    """Fix a part's name: company, model, mark, quality (the category stays)."""
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    mark: str = Field(default="", max_length=40)
    quality: str = Field(default="", max_length=40)


class StockAdjust(BaseModel):
    qty: int = Field(ge=-MAX_QTY, le=MAX_QTY)  # + adds, - removes (count correction)
    unit_cost: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    note: str = Field(default="", max_length=200)


class PriceSide(BaseModel):
    part: int = Field(default=0, ge=0, le=MAX_AMOUNT)
    fitting: int = Field(default=0, ge=0, le=MAX_AMOUNT)


class PartLine(BaseModel):
    """One mark of a model, with its pieces."""
    mark: str = Field(default="", max_length=40)
    quality: str = Field(default="", max_length=40)
    count: int = Field(default=0, ge=0, le=MAX_QTY)
    unit_cost: int = Field(default=0, ge=0, le=MAX_AMOUNT)  # paise per piece


class QualityPrice(BaseModel):
    quality: str = Field(default="", max_length=40)
    retailer: PriceSide = PriceSide()
    direct: PriceSide = PriceSide()


class PartsIn(BaseModel):
    """Several marks of one model at once, with the selling price of each quality."""
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    low_limit: int = Field(default=0, ge=0, le=MAX_QTY)  # the same for every line
    lines: List[PartLine] = Field(min_length=1, max_length=50)
    prices: List[QualityPrice] = Field(default=[], max_length=50)


class PriceIn(BaseModel):
    company: str = Field(min_length=1, max_length=40)
    model_name: str = Field(min_length=1, max_length=60)
    part_type: str
    quality: str = ""
    retailer: PriceSide = PriceSide()
    direct: PriceSide = PriceSide()
