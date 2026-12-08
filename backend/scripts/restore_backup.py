r"""Restore the shop's data from an "Export my data" zip (its backup/ folder).

Use it if the Atlas database is lost or damaged:
1. In Atlas, make a new empty database (or drop the broken one).
2. Put that MONGO_URL and DB_NAME in backend/.env (never in chat or git).
3. Run from backend/:

       .venv\Scripts\python.exe scripts\restore_backup.py C:\path\to\repairstock-data-2026-12-08.zip

It refuses to write into a database that already has shop data, so it can
never mix two shops or overwrite good data. The owner login is not in the
backup: on Render, the first start recreates it from BOOTSTRAP_ADMIN_* (or
use scripts\reset_owner_password.py).
"""
import asyncio
import sys
import zipfile
from pathlib import Path

from bson import json_util

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.config import settings  # noqa: E402
from app.db.session import db_manager  # noqa: E402

# Made automatically at startup, so they may exist in an "empty" database.
REPLACED = {"categories"}


async def main(zip_path: str):
    with zipfile.ZipFile(zip_path) as zf:
        files = {Path(n).stem: zf.read(n) for n in zf.namelist() if n.startswith("backup/") and n.endswith(".json")}
    if not files:
        print("This zip has no backup/ folder. Export again from Settings with the latest app.")
        return
    await db_manager.connect_to_database()
    db = db_manager.db
    busy = [name for name in files if name not in REPLACED and await db[name].find_one({}, {"_id": 1})]
    if busy:
        print(f"Database '{settings.DB_NAME}' already has data in: {', '.join(busy)}. Nothing changed.")
        print("Restore only into an empty database.")
        return
    print(f"Restoring into database '{settings.DB_NAME}':")
    for name, raw in sorted(files.items()):
        docs = json_util.loads(raw)
        if name in REPLACED:
            await db[name].delete_many({})
        if docs:
            await db[name].insert_many(docs)
        print(f"  {name}: {len(docs)}")
    print("Done. Restart the Render service so it rebuilds its indexes.")
    await db_manager.close_database_connection()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    asyncio.run(main(sys.argv[1]))
