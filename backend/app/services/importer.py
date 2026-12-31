"""CSV import with downloadable sample files.

Imports check every row first and save nothing if any row is wrong.
CSV files use rupees (1250.50); the app stores paise.
"""
import csv
import io

from app.core.errors import BusinessError
from app.db.session import transaction
from app.schemas.limits import MAX_AMOUNT, MAX_QTY
from app.schemas.parties import PartyIn
from app.services import categories as cat_service
from app.services import stock as stock_service
from app.services.catalog import find_or_create_stock, known_names, model_key_of, normalise_part, stock_key
from app.services.parties import create_party
from app.utils.csvfile import csv_bytes
from app.utils.money import rupees_to_paise
from app.utils.text import clean, norm_key


SAMPLES = {
    "retailers": (
        ["shop_name", "owner_name", "mobile", "address", "opening_balance"],
        [["Shree Mobile", "Ramesh Patel", "9876543210", "Main Road, Surat", "1500"], ["Om Telecom", "", "9123456780", "Station Road", "0"]],
    ),
    "suppliers": (
        ["name", "mobile", "address", "opening_balance"],
        [["Mercury Parts", "9800000001", "Ahmedabad", "12000"]],
    ),
    "stock": (
        ["category", "company", "model", "mark", "quality", "count", "cost_price", "low_limit"],
        [
            ["Display", "Vivo", "Y200", "Mercury", "AAA", "2", "650", "1"],
            ["Display", "Samsung", "S24 Ultra", "FLYCDI", "AMOLED", "1", "4500", "1"],
            ["Battery", "Vivo", "Y200", "Ticon", "", "3", "350", "1"],
            ["Middle", "Vivo", "Y200", "", "", "4", "200", "2"],
        ],
    ),
}
MAX_ROWS = 5000


def sample_csv(kind: str) -> bytes:
    if kind not in SAMPLES:
        raise BusinessError("Unknown sample", 404)
    header, rows = SAMPLES[kind]
    return csv_bytes(header, rows)


def read_rows(raw: bytes, kind: str):
    if len(raw) > 2_000_000:
        raise BusinessError("File is too big (2 MB max)")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")
    reader = csv.DictReader(io.StringIO(text))
    header = [norm_key(h).replace(" ", "_") for h in (reader.fieldnames or [])]
    missing = [h for h in SAMPLES[kind][0] if h not in header and h not in ("low_limit", "address", "mobile", "mark", "quality", "owner_name")]
    if missing:
        raise BusinessError(f"Missing column(s): {', '.join(missing)}. Download the sample file to see the format.")
    rows = []
    for raw_row in reader:
        row = {norm_key(k).replace(" ", "_"): clean(v) for k, v in raw_row.items() if k}
        if any(row.values()):
            rows.append(row)
    if not rows:
        raise BusinessError("The file has no rows")
    if len(rows) > MAX_ROWS:
        raise BusinessError(f"Too many rows ({MAX_ROWS} max)")
    return rows


def _amount(value, errors, line, column, allow_negative=False):
    try:
        paise = rupees_to_paise(value)
    except (ValueError, ArithmeticError):  # junk, "inf", "nan"
        errors.append(f"Row {line}: {column} '{value}' is not an amount")
        return 0
    if paise < 0 and not allow_negative:
        errors.append(f"Row {line}: {column} cannot be negative")
    if abs(paise) > MAX_AMOUNT:
        errors.append(f"Row {line}: {column} is too big")
        return 0
    return paise


def _count(value, errors, line, column):
    try:
        n = int(float(value or 0))
        if n < 0 or n > MAX_QTY:
            raise ValueError
        return n
    except (ValueError, OverflowError):
        errors.append(f"Row {line}: {column} '{value}' must be a whole number")
        return 0


async def import_rows(db, kind: str, raw: bytes) -> dict:
    if kind not in SAMPLES:
        raise BusinessError("Unknown import type", 404)
    rows = read_rows(raw, kind)
    errors, parsed = [], []

    if kind in ("retailers", "suppliers"):
        party_type = kind[:-1]
        coll = db[kind]
        seen = set()
        for i, row in enumerate(rows, start=2):
            name = row.get("shop_name") if kind == "retailers" else row.get("name")
            if not name:
                errors.append(f"Row {i}: name is empty")
                continue
            key = norm_key(name)
            if key in seen or await coll.find_one({"name_key": key}, {"_id": 1}):
                errors.append(f"Row {i}: {name} already exists")
            seen.add(key)
            balance = _amount(row.get("opening_balance"), errors, i, "opening_balance", allow_negative=True)
            parsed.append(PartyIn(name=name[:100], owner_name=(row.get("owner_name") or "")[:100], mobile=row.get("mobile", "")[:20],
                                  address=row.get("address", "")[:300], opening_balance=balance))
        if errors:
            return {"saved": 0, "errors": errors[:50]}
        async with transaction() as s:
            for body in parsed:
                await create_party(db, party_type, body, s)
        return {"saved": len(parsed), "errors": []}

    # stock
    cats = await cat_service.list_categories(db)
    by_label = {norm_key(c["label"]): c["key"] for c in cats} | {c["key"]: c["key"] for c in cats}
    seen = set()
    for i, row in enumerate(rows, start=2):
        part_type = by_label.get(norm_key(row.get("category")))
        if not clean(row.get("company")):
            errors.append(f"Row {i}: company is empty")
        if not clean(row.get("model")):
            errors.append(f"Row {i}: model is empty")
        if not part_type:
            names = ", ".join(c["label"] for c in cats)
            errors.append(f"Row {i}: category '{row.get('category')}' is not one of {names}")
            continue
        _, mark, quality = await normalise_part(db, part_type, row.get("mark", ""), row.get("quality", ""))
        key = (norm_key(f"{row.get('company')} {row.get('model')}"), part_type, norm_key(mark), norm_key(quality))
        if key in seen:
            errors.append(f"Row {i}: the same part appears twice")
        elif clean(row.get("company")) and clean(row.get("model")) and await db.stock.find_one(
                {"key": stock_key(model_key_of(row.get("company"), row.get("model")), part_type, mark, quality)}, {"_id": 1}):
            # Importing the same file twice must not double the counts:
            # parts already in stock are changed on the Stock page.
            errors.append(f"Row {i}: {clean(row.get('company'))} {clean(row.get('model'))} is already in stock; "
                          "change its count on the Stock page instead")
        seen.add(key)
        count = _count(row.get("count"), errors, i, "count")
        cost = _amount(row.get("cost_price"), errors, i, "cost_price")
        low = _count(row.get("low_limit"), errors, i, "low_limit")
        parsed.append((clean(row.get("company"))[:40], clean(row.get("model"))[:60], part_type, mark, quality, count, cost, low))
    if errors:
        return {"saved": 0, "errors": errors[:50]}
    async with transaction() as s:
        names = await known_names(db, s)
        for company, model, part_type, mark, quality, count, cost, low in parsed:
            row = await find_or_create_stock(db, company, model, part_type, mark, quality, low, s, names)
            if low:
                await db.stock.update_one({"id": row["id"]}, {"$set": {"low_limit": low}}, session=s)
            if count:
                await stock_service.change_stock(db, row["id"], count, cost=count * cost, reason="import", note="CSV import", session=s)
    return {"saved": len(parsed), "errors": []}
