from datetime import datetime, timezone
from typing import Optional
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class User(BaseModel):
    """The shop owner, the only person who logs in."""

    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: str  # always "admin"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Token(BaseModel):
    access_token: str
    token_type: str
    user: User


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
