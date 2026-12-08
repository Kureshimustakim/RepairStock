"""CSV import with downloadable sample files, and Export my data.

Imports check every row first and save nothing if any row is wrong.
CSV files use rupees (1250.50); the app stores paise.
"""
import csv
import io
import zipfile
from datetime import date

from bson import json_util

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response, StreamingResponse

from app.api import deps
from app.api.v1.routes.catalog import find_or_create_stock, normalise_part
from app.api.v1.routes.parties import create_party
from app.schemas.parties import PartyIn
from app.db.session import db_manager, transaction
from app.services import stock as stock_service
from app.services import categories as cat_service
from app.core.errors import BusinessError
from app.utils.dates import now_iso, today
from app.utils.money import paise_to_rupees, rupees_to_paise
from app.utils.text import clean, norm_key

router = APIRouter(dependencies=[Depends(deps.get_owner)])

SAMPLES = {
    "retailers": (
        ["shop_name", "mobile", "address", "opening_balance"],
        [["Shree Mobile", "9876543210", "Main Road, Surat", "1500"], ["Om Telecom", "9123456780", "Station Road", "0"]],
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


def _csv_bytes(header, rows) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(header)
    writer.writerows(rows)
    return ("﻿" + buf.getvalue()).encode("utf-8")  # BOM so Excel shows rupee text right


@router.get("/sample/{kind}")
async def sample_file(kind: str):
    if kind not in SAMPLES:
        raise BusinessError("Unknown sample", 404)
    header, rows = SAMPLES[kind]
    return Response(
        _csv_bytes(header, rows), media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{kind}-sample.csv"'},
    )


async def _read_rows(file: UploadFile, kind: str):
    raw = await file.read()
    if len(raw) > 2_000_000:
        raise BusinessError("File is too big (2 MB max)")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")
    reader = csv.DictReader(io.StringIO(text))
    header = [norm_key(h).replace(" ", "_") for h in (reader.fieldnames or [])]
    missing = [h for h in SAMPLES[kind][0] if h not in header and h not in ("low_limit", "address", "mobile", "mark", "quality")]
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
    except ValueError:
        errors.append(f"Row {line}: {column} '{value}' is not an amount")
        return 0
    if paise < 0 and not allow_negative:
        errors.append(f"Row {line}: {column} cannot be negative")
    return paise


def _count(value, errors, line, column):
    try:
        n = int(float(value or 0))
        if n < 0:
            raise ValueError
        return n
    except ValueError:
        errors.append(f"Row {line}: {column} '{value}' must be a whole number")
        return 0


@router.post("/import/{kind}")
async def import_csv(kind: str, file: UploadFile = File(...)):
    if kind not in SAMPLES:
        raise BusinessError("Unknown import type", 404)
    db = db_manager.db
    rows = await _read_rows(file, kind)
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
            parsed.append(PartyIn(name=name[:100], mobile=row.get("mobile", "")[:20], address=row.get("address", "")[:300], opening_balance=balance))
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
        seen.add(key)
        count = _count(row.get("count"), errors, i, "count")
        cost = _amount(row.get("cost_price"), errors, i, "cost_price")
        low = _count(row.get("low_limit"), errors, i, "low_limit")
        parsed.append((clean(row.get("company"))[:40], clean(row.get("model"))[:60], part_type, mark, quality, count, cost, low))
    if errors:
        return {"saved": 0, "errors": errors[:50]}
    async with transaction() as s:
        for company, model, part_type, mark, quality, count, cost, low in parsed:
            row = await find_or_create_stock(db, company, model, part_type, mark, quality, low, s)
            if low:
                await db.stock.update_one({"id": row["id"]}, {"$set": {"low_limit": low}}, session=s)
            if count:
                await stock_service.change_stock(db, row["id"], count, cost=count * cost, reason="import", note="CSV import", session=s)
    return {"saved": len(parsed), "errors": []}


# ---------- export ----------

EXPORTS = {
    "retailers.csv": ("retailers", ["name", "mobile", "address", "opening_balance", "balance"], ["opening_balance", "balance"]),
    "suppliers.csv": ("suppliers", ["name", "mobile", "address", "opening_balance", "balance"], ["opening_balance", "balance"]),
    "ledgers.csv": ("ledger_lines", ["date", "party_type", "party_name", "kind", "amount", "balance_after", "mode", "note"], ["amount", "balance_after"]),
    "stock.csv": ("stock", ["part_type", "company", "model_name", "mark", "quality", "count", "total_cost", "low_limit"], ["total_cost"]),
    "cash_gpay_flow.csv": ("payments", ["date", "direction", "mode", "amount", "purpose", "category", "party_name", "note"], ["amount"]),
    "repairs.csv": ("repairs", ["date", "token", "customer_type", "customer_name", "customer_phone", "retailer_name", "phone_model", "problem", "status", "total", "paid_now", "mode"], ["total", "paid_now"]),
    "sales.csv": ("sales", ["date", "bill_no", "retailer_name", "total", "paid_now", "mode", "status"], ["total", "paid_now"]),
    "purchases.csv": ("purchases", ["date", "bill_no", "bill_ref", "supplier_name", "total", "paid_now", "mode", "status"], ["total", "paid_now"]),
    "damaged_parts.csv": ("damaged_parts", ["date", "label", "qty", "cost", "state", "reason", "supplier_name"], ["cost"]),
    "stock_history.csv": ("stock_history", ["date", "label", "qty", "cost", "count_after", "reason", "note"], ["cost"]),
}


# Not copied into the backup: the login (recreated from Render settings),
# short-lived records, and this app's own bookkeeping.
NOT_IN_BACKUP = {"users", "request_ids", "login_failures", "app_state"}


@router.get("/backup-status")
async def backup_status():
    """When "Export my data" was last made, for the backup reminder."""
    db = db_manager.db
    doc = await db.app_state.find_one({"_id": "backup"}) or {}
    days = (date.fromisoformat(today()) - date.fromisoformat(doc["date"])).days if doc.get("date") else None
    has_data = bool(await db.payments.find_one({}, {"_id": 1}) or await db.repairs.find_one({}, {"_id": 1}))
    return {"last_at": doc.get("last_at"), "days": days, "has_data": has_data}


@router.get("/export")
async def export_all():
    """Export my data: a zip of CSV files (amounts in rupees)."""
    db = db_manager.db
    expenses = [p async for p in db.payments.find({"purpose": "expense"}, {"_id": 0}).sort("date", 1)]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for filename, (collection, columns, money) in EXPORTS.items():
            rows = []
            async for doc in db[collection].find({}, {"_id": 0}).sort("created_at", 1):
                rows.append([paise_to_rupees(doc.get(c) or 0) if c in money else doc.get(c, "") for c in columns])
            zf.writestr(filename, _csv_bytes(columns, rows))
        zf.writestr("expenses.csv", _csv_bytes(
            ["date", "category", "amount", "mode", "note"],
            [[e["date"], e.get("category"), paise_to_rupees(e["amount"]), e["mode"], e.get("note") or ""] for e in expenses],
        ))
        # Full copy of every record, to restore the database if it is ever lost
        # (backend/scripts/restore_backup.py). The CSV files above are for reading.
        for name in sorted(await db.list_collection_names()):
            if name in NOT_IN_BACKUP or name.startswith("system."):
                continue
            docs = [d async for d in db[name].find({})]
            zf.writestr(f"backup/{name}.json", json_util.dumps(docs, json_options=json_util.RELAXED_JSON_OPTIONS))
    await db.app_state.update_one({"_id": "backup"}, {"$set": {"last_at": now_iso(), "date": today()}}, upsert=True)
    buf.seek(0)
    return StreamingResponse(
        buf, media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="repairstock-data-{today()}.zip"'},
    )
