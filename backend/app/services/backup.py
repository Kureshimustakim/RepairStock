"""Export my data (CSV for Excel + full JSON backup) and the backup reminder."""
import io
import zipfile
from datetime import date

from bson import json_util

from app.utils.csvfile import csv_bytes
from app.utils.dates import now_iso, today
from app.utils.money import paise_to_rupees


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


async def backup_status(db) -> dict:
    """When "Export my data" was last made, for the backup reminder."""
    doc = await db.app_state.find_one({"_id": "backup"}) or {}
    days = (date.fromisoformat(today()) - date.fromisoformat(doc["date"])).days if doc.get("date") else None
    has_data = bool(await db.payments.find_one({}, {"_id": 1}) or await db.repairs.find_one({}, {"_id": 1}))
    return {"last_at": doc.get("last_at"), "days": days, "has_data": has_data}


async def mark_backup_done(db) -> None:
    """Remember today's backup, for the reminder."""
    await db.app_state.update_one({"_id": "backup"}, {"$set": {"last_at": now_iso(), "date": today()}}, upsert=True)


async def export_zip(db, record: bool = True) -> io.BytesIO:
    """Export my data: a zip of CSV files (amounts in rupees) plus a full
    JSON copy under backup/. With record=False the app marks the backup done
    itself, only once the file has really been saved or shared; older apps
    don't ask for that, so their export still counts straight away."""
    expenses = [p async for p in db.payments.find({"purpose": "expense"}, {"_id": 0}).sort("date", 1)]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for filename, (collection, columns, money) in EXPORTS.items():
            rows = []
            async for doc in db[collection].find({}, {"_id": 0}).sort("created_at", 1):
                rows.append([paise_to_rupees(doc.get(c) or 0) if c in money else doc.get(c, "") for c in columns])
            zf.writestr(filename, csv_bytes(columns, rows))
        zf.writestr("expenses.csv", csv_bytes(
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
    if record:
        await mark_backup_done(db)
    buf.seek(0)
    return buf
