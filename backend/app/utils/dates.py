"""Dates and times. Stored times are UTC ISO strings; daily and monthly
grouping uses the shop's local date (India)."""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

SHOP_TZ = ZoneInfo("Asia/Kolkata")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def today() -> str:
    """Shop's local date, YYYY-MM-DD."""
    return datetime.now(SHOP_TZ).date().isoformat()
