"""
Security helpers for RepairStock: password hashing, login tokens, lockout
"""
import re
from collections import OrderedDict
from typing import Optional, Tuple
from datetime import datetime, timezone, timedelta
import bcrypt
from jose import jwt
from app.core.config import settings



class BoundedRateLimiter:
    """Simple bounded rate limiter that evicts oldest IPs when full.

    Shared by any endpoint that needs IP-based throttling on top of (or
    instead of) per-account lockout -- e.g. public repair tracking, and
    login, where a distributed attempt across many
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
    # iat: when the token was made. Tokens made before the last password
    # change are refused (see api/deps.py).
    to_encode.update({"exp": expire, "iat": int(datetime.now(timezone.utc).timestamp())})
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
