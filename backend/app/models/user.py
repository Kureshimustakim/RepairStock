from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
from typing import Optional
import uuid
from datetime import datetime, timezone
from app.core.security import (
    is_valid_username,
    validate_password_strength,
    sanitize_input,
)


class UserPermissions(BaseModel):
    products: bool = True
    customers: bool = True
    suppliers: bool = True
    sales: bool = True
    purchases: bool = True
    payments: bool = True
    reports: bool = True
    users: bool = False  # Only admin can manage users


class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: str  # admin, staff, or retailer
    permissions: Optional[UserPermissions] = None
    loyalty_points: int = 0
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    password: str
    role: str = "staff"
    permissions: Optional[UserPermissions] = None

    @field_validator("username")
    @classmethod
    def validate_username(cls, v):
        if not is_valid_username(v):
            raise ValueError(
                "Username must be 3-20 characters, start with a letter, and contain only alphanumeric characters and underscores"
            )
        return sanitize_input(v, max_length=20)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        is_valid, error_msg = validate_password_strength(v)
        if not is_valid:
            raise ValueError(error_msg)
        return v

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v):
        return sanitize_input(v, max_length=100)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v):
        if v is None:
            return None
        sanitized = sanitize_input(v, max_length=20)
        return sanitized or None

    @field_validator("permissions", mode="before")
    @classmethod
    def validate_permissions(cls, v):
        if v is None:
            return None
        if isinstance(v, dict):
            # Convert dict to UserPermissions object
            return UserPermissions(**v)
        if isinstance(v, UserPermissions):
            return v
        return None


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    permissions: Optional[UserPermissions] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v):
        if v is None:
            return None
        sanitized = sanitize_input(v, max_length=20)
        return sanitized or None


class UserPermissionsUpdate(BaseModel):
    permissions: UserPermissions


class UserLogin(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str
    user: User
