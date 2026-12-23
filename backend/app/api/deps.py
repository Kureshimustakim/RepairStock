from fastapi import Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from jwt import PyJWTError as JWTError

from app.core.config import settings
from app.db.session import db_manager
from app.schemas.auth import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")


async def get_owner(token: str = Depends(oauth2_scheme)) -> User:
    """Only the shop owner (role admin) can use the app."""
    if db_manager.db is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not available")

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
    except JWTError:
        raise credentials_exception
    if not user_id:
        raise credentials_exception

    user = await db_manager.db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None or user.get("role") != "admin":
        raise credentials_exception
    # After a password change, logins made before it (other phones, other
    # computers) must log in again with the new password.
    if int(payload.get("iat") or 0) < int(user.get("password_changed_at") or 0):
        raise credentials_exception
    return User(**user)


class Page:
    """One page of a list: skip the first `skip` rows, return up to `limit`."""

    def __init__(self, skip: int, limit: int):
        self.skip = skip
        self.limit = limit


def paging(default: int, maximum: int):
    """`page: Page = Depends(paging(50, 500))` adds ?skip= and ?limit= to a
    list route, with that default page size and upper limit."""

    def dependency(skip: int = Query(0, ge=0), limit: int = Query(default, ge=1, le=maximum)) -> Page:
        return Page(skip, limit)

    return dependency
