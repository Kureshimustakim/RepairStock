from datetime import timedelta, datetime, timezone
import logging
import uuid
import secrets

from fastapi import APIRouter, Depends, Form, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from app.api import deps
from app.core import security
from app.core.config import settings
from app.db.session import db_manager
from app.models.user import User, UserCreate, Token, UserPermissions
from starlette.responses import Response as StarletteResponse
from app.core.security import BoundedRateLimiter
from app.services.audit_log import log_audit_event

router = APIRouter()
logger = logging.getLogger(__name__)

# IP-based rate limiting, on top of the existing per-account lockout in
# login (which alone doesn't stop a distributed attempt spread across many
# different usernames from the same IP).
_login_limiter = BoundedRateLimiter(max_ips=10000, window=15 * 60, limit=10)
_register_limiter = BoundedRateLimiter(max_ips=10000, window=60 * 60, limit=5)
_forgot_password_limiter = BoundedRateLimiter(max_ips=10000, window=60 * 60, limit=5)


@router.post("/register", response_model=User)
async def register(
    request: Request,
    user_input: UserCreate,
    current_user: User | None = Depends(deps.get_current_user_optional),
):
    # Only rate-limit public/unauthenticated self-signup -- an authenticated
    # admin legitimately creating several staff accounts in a row shouldn't
    # get throttled.
    if current_user is None:
        client_ip = request.client.host if request.client else "unknown"
        if _register_limiter.is_rate_limited(client_ip):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many registration attempts. Please try again later.",
            )
    try:
        # Sanitize and validate username
        sanitized_username = security.sanitize_input(user_input.username, max_length=20)
        if not security.is_valid_username(sanitized_username):
            raise HTTPException(status_code=400, detail="Invalid username format")

        # Check for existing user with sanitized query
        query = security.sanitize_mongodb_query({"username": sanitized_username})
        existing = await db_manager.db.users.find_one(query, {"_id": 0})
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")

        # Check for existing email
        email_query = security.sanitize_mongodb_query(
            {"email": user_input.email.lower().strip()}
        )
        existing_email = await db_manager.db.users.find_one(email_query, {"_id": 0})
        if existing_email:
            raise HTTPException(status_code=400, detail="Email already exists")

        # Validate password strength (already validated by Pydantic, but double-check)
        is_valid, error_msg = security.validate_password_strength(user_input.password)
        if not is_valid:
            raise HTTPException(status_code=400, detail=error_msg)

        # Enforce role restrictions for public calls
        if current_user is None or current_user.role != "admin":
            # public signup may only create staff users
            user_input.role = "staff"

        # Handle permissions
        default_permissions = UserPermissions()
        if user_input.permissions:
            if isinstance(user_input.permissions, UserPermissions):
                default_permissions = user_input.permissions
            else:
                try:
                    default_permissions = UserPermissions(**user_input.permissions)
                except Exception as e:
                    logger.error(f"Error converting permissions: {e}")
                    default_permissions = UserPermissions()
        elif user_input.role == "admin":
            default_permissions = UserPermissions(users=True)
        elif user_input.role == "retailer":
            default_permissions = UserPermissions(
                products=True,
                customers=False,
                suppliers=False,
                sales=False,
                purchases=False,
                payments=False,
                reports=False,
                users=False,
            )

        hashed_password = security.get_password_hash(user_input.password)
        user_id = str(uuid.uuid4())

        doc = {
            "id": user_id,
            "username": sanitized_username,
            "email": user_input.email.lower().strip(),
            "full_name": security.sanitize_input(user_input.full_name, max_length=100),
            "phone": (
                security.sanitize_input(user_input.phone, max_length=20)
                if user_input.phone
                else None
            ),
            "role": user_input.role,
            "permissions": default_permissions.model_dump(),
            "hashed_password": hashed_password,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "failed_login_attempts": 0,
            "lockout_until": None,
        }

        await db_manager.db.users.insert_one(doc)

        # Auto-create customer record for retailer users
        if user_input.role == "retailer" and user_input.phone:
            existing_customer = await db_manager.db.customers.find_one(
                {"phone": security.sanitize_input(user_input.phone, max_length=20)}, {"_id": 0, "id": 1}
            )
            if not existing_customer:
                from app.models.customer import Customer
                customer_obj = Customer(
                    name=security.sanitize_input(user_input.full_name, max_length=100),
                    phone=security.sanitize_input(user_input.phone, max_length=20),
                    email=user_input.email.lower().strip() if user_input.email else None,
                    customer_type="retailer",
                    portal_user_id=user_id,
                )
                await db_manager.db.customers.insert_one(customer_obj.model_dump())
            else:
                # Link existing customer to this user
                await db_manager.db.customers.update_one(
                    {"id": existing_customer["id"]},
                    {"$set": {"customer_type": "retailer", "portal_user_id": user_id}}
                )

        client_ip = request.client.host if request.client else "unknown"
        creator = current_user.username if current_user else "anonymous"
        logger.info(f"User created: {sanitized_username} by {creator} from {client_ip}")

        return_user = await db_manager.db.users.find_one(
            {"id": user_id}, {"_id": 0, "hashed_password": 0}
        )
        if not return_user:
            raise HTTPException(
                status_code=500, detail="Failed to retrieve created user"
            )

        if return_user.get("permissions"):
            return_user["permissions"] = UserPermissions(**return_user["permissions"])
        return User(**return_user)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating user: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to create user")


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    remember_me: bool = Form(False),
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available. Please check MongoDB connection.",
        )

    client_ip = request.client.host if request.client else "unknown"
    if _login_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )

    sanitized_username = security.sanitize_input(form_data.username, max_length=20)
    user = await db_manager.db.users.find_one(
        {"username": sanitized_username}, {"_id": 0}
    )

    if user:
        is_locked, lockout_msg = security.check_account_locked(
            user.get("lockout_until")
        )
        if is_locked:
            logger.warning(f"Login attempt for locked account: {sanitized_username}")
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail=lockout_msg or "Account is temporarily locked",
            )

        password_verified = security.verify_password(
            form_data.password, user.get("hashed_password", "")
        )

        if password_verified:
            await db_manager.db.users.update_one(
                {"id": user["id"]},
                {"$set": {"failed_login_attempts": 0, "lockout_until": None}},
            )

            logger.info(f"Successful login: {sanitized_username} from {client_ip}")
            await log_audit_event("login", sanitized_username, f"from {client_ip}")

            access_token_expires = (
                timedelta(days=30)
                if remember_me
                else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
            )
            access_token = security.create_access_token(
                data={"sub": user["id"]}, expires_delta=access_token_expires
            )

            if user.get("permissions") and isinstance(user["permissions"], dict):
                user["permissions"] = UserPermissions(**user["permissions"])
            elif not user.get("permissions"):
                if user.get("role") == "admin":
                    user["permissions"] = UserPermissions(users=True)
                else:
                    user["permissions"] = UserPermissions()

            return Token(
                access_token=access_token, token_type="bearer", user=User(**user)
            )
        else:
            failed_attempts = user.get("failed_login_attempts", 0) + 1
            max_attempts = 5
            update_data = {"failed_login_attempts": failed_attempts}

            if failed_attempts >= max_attempts:
                lockout_time = security.calculate_lockout_time(failed_attempts)
                update_data["lockout_until"] = lockout_time.isoformat()
                logger.warning(f"Account locked: {sanitized_username}")
            else:
                update_data["lockout_until"] = None

            await db_manager.db.users.update_one(
                {"id": user["id"]}, {"$set": update_data}
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )


@router.get("/me", response_model=User)
async def get_me(current_user: User = Depends(deps.get_current_user)):
    return current_user


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/forgot-password")
async def forgot_password(request: Request, request_data: ForgotPasswordRequest):
    """Receive email and create password reset token."""
    from app.services.email import send_password_reset_email

    client_ip = request.client.host if request.client else "unknown"
    if _forgot_password_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many password reset requests. Please try again later.",
        )

    user = await db_manager.db.users.find_one(
        {"email": request_data.email.lower().strip()}, {"_id": 0}
    )
    if user:
        reset_token = secrets.token_urlsafe(48)
        reset_expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        await db_manager.db.users.update_one(
            {"id": user["id"]},
            {
                "$set": {
                    "reset_password_token": reset_token,
                    "reset_password_expires": reset_expires,
                }
            },
        )
        sent = send_password_reset_email(user["email"], reset_token)
        if not sent:
            # SMTP not configured — log that a reset was requested (without exposing the token)
            logger.warning(
                f"SMTP not configured. Password reset requested for {user['email']} but email could not be sent."
            )
        else:
            logger.info(f"Password reset email sent to {user['email']}")

    return {
        "message": "If an account exists, a password reset link has been sent to the provided email address."
    }


@router.post("/reset-password")
async def reset_password(request_data: ResetPasswordRequest):
    """Reset user password by token."""
    now = datetime.now(timezone.utc).isoformat()
    user = await db_manager.db.users.find_one(
        {
            "reset_password_token": request_data.token,
            "reset_password_expires": {"$gte": now},
        },
        {"_id": 0},
    )
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    is_valid, error_message = security.validate_password_strength(request_data.new_password)
    if not is_valid:
        raise HTTPException(status_code=400, detail=error_message)

    hashed_password = security.get_password_hash(request_data.new_password)
    await db_manager.db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {
                "hashed_password": hashed_password,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
            "$unset": {
                "reset_password_token": "",
                "reset_password_expires": "",
            },
        },
    )

    logger.info(f"Password reset completed for user {user.get('username')}")
    return {"message": "Password has been reset successfully."}
