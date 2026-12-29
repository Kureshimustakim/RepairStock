"""Request bodies for the parties routes."""
from pydantic import BaseModel, Field
from app.schemas.limits import MAX_AMOUNT


class PartyIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)  # shop name for a retailer
    owner_name: str = Field(default="", max_length=100)  # retailers only, optional
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)
    opening_balance: int = Field(default=0, ge=-MAX_AMOUNT, le=MAX_AMOUNT)  # paise; retailer owes us / we owe supplier


class PartyUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    owner_name: str = Field(default="", max_length=100)
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)


class OpeningFix(BaseModel):
    opening_balance: int = Field(ge=-MAX_AMOUNT, le=MAX_AMOUNT)  # paise, the correct opening balance


class ActiveIn(BaseModel):
    active: bool
