from typing import Generator, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from app.core.config import settings
from app.models.user import User, UserPermissions
from app.db.session import db_manager

# Update tokenUrl to match new API structure
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False
)


async def get_current_user(token: str = Depends(oauth2_scheme)) -> User:
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available. Please check MongoDB connection.",
        )

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = await db_manager.db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise credentials_exception

    # Convert permissions dict to UserPermissions object if exists
    if user.get("permissions") and isinstance(user["permissions"], dict):
        user["permissions"] = UserPermissions(**user["permissions"])
    elif not user.get("permissions"):
        # Set default permissions based on role
        if user.get("role") == "admin":
            user["permissions"] = UserPermissions(users=True)
        else:
            user["permissions"] = UserPermissions()

    return User(**user)


async def get_admin_user(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


async def get_retailer_user(current_user: User = Depends(get_current_user)) -> User:
    """Get current user if they are a retailer"""
    if current_user.role != "retailer":
        raise HTTPException(status_code=403, detail="Retailer access required")
    return current_user


async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme_optional),
) -> Optional[User]:
    """Return the current user if token is valid otherwise None. Used for endpoints that can be accessed publically but also accept logged-in users."""
    if not token:
        return None
    try:
        return await get_current_user(token)
    except HTTPException:
        return None


async def get_staff_or_admin_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Get current user if they are staff or admin"""
    if current_user.role not in ["admin", "staff"]:
        raise HTTPException(status_code=403, detail="Staff or admin access required")
    return current_user


def require_permission(permission_name: str):
    async def permission_dependency(current_user: User = Depends(get_current_user)) -> User:
        permissions = current_user.permissions
        if permissions is None or not getattr(permissions, permission_name, False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission_name}' is required",
            )
        return current_user

    return permission_dependency
