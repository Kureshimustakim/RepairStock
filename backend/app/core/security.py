"""
Security utilities for RealRepair application
"""
import re
import secrets
from collections import OrderedDict
from typing import Optional, Tuple
from datetime import datetime, timezone, timedelta
import logging
import bcrypt
from jose import jwt
from app.core.config import settings

logger = logging.getLogger(__name__)


class BoundedRateLimiter:
    """Simple bounded rate limiter that evicts oldest IPs when full.

    Shared by any endpoint that needs IP-based throttling on top of (or
    instead of) per-account lockout -- e.g. public repair tracking, and
    login/register/forgot-password where a distributed attempt across many
    different accounts isn't caught by per-account lockout alone.
    """

    def __init__(self, max_ips: int, window: int, limit: int):
        self._store: OrderedDict = OrderedDict()
        self._max_ips = max_ips
        self._window = window
        self._limit = limit

    def is_rate_limited(self, key: str) -> bool:
        now_ts = datetime.now(timezone.utc).timestamp()
        attempts = self._store.get(key, [])
        # Filter to only recent attempts within the window
        attempts = [ts for ts in attempts if now_ts - ts < self._window]

        if len(attempts) >= self._limit:
            self._store[key] = attempts
            return True

        attempts.append(now_ts)
        self._store[key] = attempts
        # Move to end (most recently used)
        self._store.move_to_end(key)

        # Evict oldest entries if we exceed max tracked IPs
        while len(self._store) > self._max_ips:
            self._store.popitem(last=False)

        return False

def get_password_hash(password: str) -> str:
    """Hash a password using bcrypt."""
    msg = password.encode('utf-8')
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(msg, salt).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against a hash."""
    msg = plain_password.encode('utf-8')
    h = hashed_password.encode('utf-8')
    return bcrypt.checkpw(msg, h)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def validate_password_strength(password: str) -> Tuple[bool, Optional[str]]:
    """
    Validate password strength.
    Returns (is_valid, error_message)
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    
    if not re.search(r'[A-Z]', password):
        return False, "Password must contain at least one uppercase letter"
    
    if not re.search(r'[a-z]', password):
        return False, "Password must contain at least one lowercase letter"
    
    if not re.search(r'\d', password):
        return False, "Password must contain at least one digit"
    
    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
        return False, "Password must contain at least one special character"
    
    # Check for common weak passwords
    common_passwords = [
        'password', '12345678', 'qwerty', 'abc123', 'password123',
        'admin123', 'welcome', 'monkey', '1234567890', 'letmein'
    ]
    if password.lower() in common_passwords:
        return False, "Password is too common. Please choose a stronger password"
    
    return True, None

def sanitize_input(value: str, max_length: Optional[int] = None) -> str:
    """
    Sanitize user input to prevent injection attacks.
    Removes potentially dangerous characters and limits length.
    """
    if not isinstance(value, str):
        return str(value)
    
    # Remove null bytes and control characters (except newline, tab, carriage return)
    sanitized = re.sub(r'[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]', '', value)
    
    # Limit length if specified
    if max_length and len(sanitized) > max_length:
        sanitized = sanitized[:max_length]
    
    return sanitized.strip()

def sanitize_mongodb_query(query: dict) -> dict:
    """
    Sanitize MongoDB query to prevent NoSQL injection.
    removes operators that could be used for injection.
    """
    dangerous_operators = ['$where', '$regex', '$code', '$function']
    sanitized = {}
    
    for key, value in query.items():
        # Remove dangerous operators
        if key in dangerous_operators:
            logger.warning(f"Attempted use of dangerous MongoDB operator: {key}")
            continue
        
        # Recursively sanitize nested dictionaries
        if isinstance(value, dict):
            sanitized[key] = sanitize_mongodb_query(value)
        elif isinstance(value, str):
            sanitized[key] = sanitize_input(value)
        else:
            sanitized[key] = value
    
    return sanitized

def check_account_locked(lockout_until: Optional[str], max_attempts: int = 5) -> Tuple[bool, Optional[str]]:
    """
    Check if account is locked due to failed login attempts.
    Returns (is_locked, lockout_message)
    """
    if not lockout_until:
        return False, None
    
    try:
        lockout_time = datetime.fromisoformat(lockout_until)
        if lockout_time > datetime.now(timezone.utc):
            remaining_minutes = int((lockout_time - datetime.now(timezone.utc)).total_seconds() / 60)
            return True, f"Account locked due to {max_attempts} failed login attempts. Try again in {remaining_minutes} minutes."
    except (ValueError, TypeError):
        # Invalid lockout_until format, treat as not locked
        return False, None
    
    return False, None

def calculate_lockout_time(failed_attempts: int, base_minutes: int = 15) -> datetime:
    """
    Calculate lockout time based on failed attempts (exponential backoff).
    """
    # Exponential backoff: 15min, 30min, 60min, 120min, max 240min
    lockout_minutes = min(base_minutes * (2 ** (failed_attempts - 1)), 240)
    return datetime.now(timezone.utc) + timedelta(minutes=lockout_minutes)

def is_valid_username(username: str) -> bool:
    """
    Validate username format.
    Requirements:
    - 3-20 characters
    - Alphanumeric and underscores only
    - Must start with a letter
    """
    if not username:
        return False
    
    if len(username) < 3 or len(username) > 20:
        return False
    
    if not re.match(r'^[a-zA-Z][a-zA-Z0-9_]*$', username):
        return False
    
    return True
