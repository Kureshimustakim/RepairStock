"""Request bodies for the parties routes."""
from pydantic import BaseModel, Field


class PartyIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)  # shop name for a retailer
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)
    opening_balance: int = 0  # paise; retailer owes us / we owe supplier


class PartyUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    mobile: str = Field(default="", max_length=20)
    address: str = Field(default="", max_length=300)


class OpeningFix(BaseModel):
    opening_balance: int  # paise, the correct opening balance


class ActiveIn(BaseModel):
    active: bool
