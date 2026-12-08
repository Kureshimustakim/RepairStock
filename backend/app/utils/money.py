"""Money is always an integer number of paise (1 rupee = 100 paise). The API
sends and receives paise too; only CSV import/export uses rupees."""
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP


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
