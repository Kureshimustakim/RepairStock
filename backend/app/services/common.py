"""Small helpers shared by every service.

Money is always an integer number of paise (1 rupee = 100 paise). The API
sends and receives paise too; only CSV import/export uses rupees.
"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from pymongo import ReturnDocument

SHOP_TZ = ZoneInfo("Asia/Kolkata")

PART_TYPES = [
    {"key": "display", "label": "Display", "has_mark": True, "has_quality": True},
    {"key": "battery", "label": "Battery", "has_mark": True, "has_quality": False},
    {"key": "charging_port", "label": "Charging port", "has_mark": False, "has_quality": False},
    {"key": "back_panel", "label": "Back panel", "has_mark": False, "has_quality": False},
    {"key": "middle", "label": "Middle", "has_mark": False, "has_quality": False},
    {"key": "camera_glass", "label": "Camera glass", "has_mark": False, "has_quality": False},
]
PART_TYPE_MAP = {p["key"]: p for p in PART_TYPES}

EXPENSE_CATEGORIES = [
    "EMI", "Electricity", "Transport", "Shop items", "Tea and food", "School fee", "Others",
]

MODES = ("cash", "gpay")


class BusinessError(Exception):
    """A rule was broken (not enough stock, unknown retailer...). Shown to the
    owner as a 400 with this message."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def new_id() -> str:
    return str(uuid.uuid4())


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def today() -> str:
    """Shop's local date, YYYY-MM-DD, used for daily and monthly grouping."""
    return datetime.now(SHOP_TZ).date().isoformat()


def clean(value) -> str:
    return " ".join(str(value or "").split())


def norm_key(value) -> str:
    return clean(value).lower()


def rupees_to_paise(value) -> int:
    """'1,250.50' / 1250.5 / '' -> 125050 / 0. Raises ValueError on junk."""
    text = str(value if value is not None else "").replace(",", "").replace("₹", "").strip()
    if text == "":
        return 0
    try:
        amount = Decimal(text)
    except InvalidOperation:
        raise ValueError(f"'{value}' is not an amount")
    return int((amount * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def paise_to_rupees(paise: int) -> str:
    """125050 -> '1250.50' (for CSV files)."""
    sign = "-" if paise < 0 else ""
    paise = abs(int(paise))
    return f"{sign}{paise // 100}.{paise % 100:02d}"


def part_label(model_name: str, part_type: str, mark: str = "", quality: str = "") -> str:
    label = PART_TYPE_MAP.get(part_type, {}).get("label", part_type)
    bits = [model_name, label] + [b for b in (mark, quality) if b]
    return " ".join(bits)


async def next_number(db, name: str, session=None) -> int:
    """Next number of a counter (repair token, bill numbers). Atomic, so two
    saves at the same moment never get the same number."""
    doc = await db.counters.find_one_and_update(
        {"_id": name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
        session=session,
    )
    return doc["seq"]


def strip_id(doc):
    if doc is not None:
        doc.pop("_id", None)
    return doc
