"""CSV import with downloadable sample files.

Imports check every row first and save nothing if any row is wrong.
CSV files use rupees (1250.50); the app stores paise.

Everything is read and written many rows at a time: asking the database for
each row took longer than the app waits when the file had some hundred rows.
"""
import csv
import io

from pymongo.errors import BulkWriteError

from app.core.errors import BusinessError
from app.db.session import transaction
from app.schemas.limits import MAX_AMOUNT, MAX_QTY
from app.schemas.parties import PartyIn
from app.services import categories as cat_service
from app.services.catalog import as_known, known_names, model_key_of, new_model, new_stock, stock_key, used_names
from app.services.ledger import new_line, party_collection
from app.services.parties import new_party
from app.services.stock import history_line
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
SHOW_ERRORS = 50
# How an Excel file starts: .xlsx (a zip) and the older .xls
EXCEL_STARTS = (b"PK\x03\x04", b"\xd0\xcf\x11\xe0")


def sample_csv(kind: str) -> bytes:
    if kind not in SAMPLES:
        raise BusinessError("Unknown sample", 404)
    header, rows = SAMPLES[kind]
    return csv_bytes(header, rows)


def read_rows(raw: bytes, kind: str):
    if len(raw) > 2_000_000:
        raise BusinessError("File is too big (2 MB max)")
    if raw.startswith(EXCEL_STARTS):
        raise BusinessError("This is an Excel file. In Excel choose File → Save as → CSV, then import that file.")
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


def _not_saved(errors: list) -> dict:
    return {"saved": 0, "errors": errors[:SHOW_ERRORS], "error_count": len(errors)}


async def _known_keys(coll, field: str, keys, session=None) -> set:
    return {d[field] async for d in coll.find({field: {"$in": list(keys)}}, {"_id": 0, field: 1}, session=session)}


async def import_rows(db, kind: str, raw: bytes) -> dict:
    """{"saved": 0, "errors": [...], "error_count"} or {"saved": rows, "errors": []};
    for stock also how many pieces came in and what they cost."""
    if kind not in SAMPLES:
        raise BusinessError("Unknown import type", 404)
    rows = read_rows(raw, kind)
    try:
        return await (_import_stock(db, rows) if kind == "stock" else _import_parties(db, kind, rows))
    except BulkWriteError:  # the same name was added on another phone since the check
        raise BusinessError("Some of these were just added by another save. Nothing was imported, please try again.", 409)


async def _import_parties(db, kind: str, rows: list) -> dict:
    party_type = kind[:-1]
    coll = party_collection(db, party_type)
    column = "shop_name" if kind == "retailers" else "name"
    there = await _known_keys(coll, "name_key", {norm_key((r.get(column) or "")[:100]) for r in rows})
    errors, parsed = [], []
    for i, row in enumerate(rows, start=2):
        name = (row.get(column) or "")[:100]
        if not name:
            errors.append(f"Row {i}: name is empty")
            continue
        key = norm_key(name)
        if key in there:
            errors.append(f"Row {i}: {name} already exists")
        there.add(key)
        balance = _amount(row.get("opening_balance"), errors, i, "opening_balance", allow_negative=True)
        parsed.append(PartyIn(name=name, owner_name=(row.get("owner_name") or "")[:100], mobile=row.get("mobile", "")[:20],
                              address=row.get("address", "")[:300], opening_balance=balance))
    if errors:
        return _not_saved(errors)

    parties, lines = [], []
    for body in parsed:
        party = new_party(body)
        if body.opening_balance:
            party["balance"] = body.opening_balance
            lines.append(new_line(party_type, party["id"], party["name"], body.opening_balance, party["balance"],
                                  kind="opening", note="Opening balance"))
        parties.append(party)
    async with transaction() as s:
        await coll.insert_many(parties, session=s)
        if lines:
            await db.ledger_lines.insert_many(lines, session=s)
    return {"saved": len(parties), "errors": []}


async def _import_stock(db, rows: list) -> dict:
    cats = await cat_service.category_map(db)
    by_label = {norm_key(c["label"]): c for c in cats.values()} | cats
    errors, parsed = [], []
    for i, row in enumerate(rows, start=2):
        company, model = clean(row.get("company"))[:40].strip(), clean(row.get("model"))[:60].strip()
        cat = by_label.get(norm_key(row.get("category")))
        mark, quality = used_names(cat, row.get("mark"), row.get("quality")) if cat else ("", "")
        key = stock_key(model_key_of(company, model), cat["key"], mark, quality) if cat else None
        parsed.append((i, row, company, model, cat, mark, quality, key))
    there = await _known_keys(db.stock, "key", {p[-1] for p in parsed if p[-1]})

    parts, seen = [], set()
    for i, row, company, model, cat, mark, quality, key in parsed:
        if not company:
            errors.append(f"Row {i}: company is empty")
        if not model:
            errors.append(f"Row {i}: model is empty")
        if not cat:
            names = ", ".join(c["label"] for c in cats.values())
            errors.append(f"Row {i}: category '{row.get('category')}' is not one of {names}")
            continue
        if key in seen:
            errors.append(f"Row {i}: the same part appears twice")
        elif company and model and key in there:
            # Importing the same file twice must not double the counts:
            # parts already in stock are changed on the Stock page.
            errors.append(f"Row {i}: {company} {model} is already in stock; change its count on the Stock page instead")
        seen.add(key)
        count = _count(row.get("count"), errors, i, "count")
        cost = _amount(row.get("cost_price"), errors, i, "cost_price")
        low = _count(row.get("low_limit"), errors, i, "low_limit")
        parts.append((company, model, cat, mark, quality, count, cost, low))
    if errors:
        return _not_saved(errors)

    async with transaction() as s:
        names = await known_names(db, s)
        keys = {model_key_of(company, model) for company, model, *_ in parts}
        models = {m["key"]: m async for m in db.phone_models.find({"key": {"$in": list(keys)}}, {"_id": 0}, session=s)}
        new_models, stock, history = [], [], []
        for company, model, cat, mark, quality, count, cost, low in parts:
            m = models.get(model_key_of(company, model))
            if not m:
                m = new_model(as_known(names, "company", company), model)
                models[m["key"]] = m
                new_models.append(dict(m))
            part = new_stock(m, cat, as_known(names, "mark", mark), as_known(names, "quality", quality), low)
            if count:
                line = history_line(part["id"], part["label"], count, count * cost, count, reason="import", note="CSV import")
                part.update(count=count, total_cost=count * cost, updated_at=line["created_at"])
                history.append(line)
            stock.append(part)
        if new_models:
            await db.phone_models.insert_many(new_models, session=s)
        await db.stock.insert_many(stock, session=s)
        if history:
            await db.stock_history.insert_many(history, session=s)
    return {"saved": len(stock), "errors": [], "pieces": sum(p["count"] for p in stock), "value": sum(p["total_cost"] for p in stock)}
