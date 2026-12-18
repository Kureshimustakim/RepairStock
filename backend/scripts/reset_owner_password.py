r"""Reset the owner's password when it is forgotten (the app has no email reset).

Run from backend/ with the same MONGO_URL and DB_NAME as Render (put them in
backend/.env, never in chat or git):

    .venv\Scripts\python.exe scripts\reset_owner_password.py

It asks for the new password, checks it is strong enough, saves it, and
clears any login lock. The owner then logs in with the new password.
"""
import asyncio
import getpass
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core import security  # noqa: E402
from app.db.session import db_manager  # noqa: E402


async def main():
    await db_manager.connect_to_database()
    db = db_manager.db
    owners = [u async for u in db.users.find({"role": "admin"}, {"_id": 0, "id": 1, "username": 1})]
    if not owners:
        print("No owner account found in this database.")
        return
    owner = owners[0]
    if len(owners) > 1:
        for i, u in enumerate(owners, 1):
            print(f"{i}. {u['username']}")
        owner = owners[int(input("Which owner? ")) - 1]
    print(f"Owner username: {owner['username']}")
    new = getpass.getpass("New password: ")
    ok, error = security.validate_password_strength(new)
    if not ok:
        print(error)
        return
    if getpass.getpass("Type it again: ") != new:
        print("The two passwords are different. Nothing changed.")
        return
    await db.users.update_one({"id": owner["id"]}, {"$set": {
        "hashed_password": security.get_password_hash(new),
        "password_changed_at": int(time.time()),  # every device must log in again
    }})
    await db.login_failures.delete_many({})  # clear every wrong-password lock
    print("Password changed. The owner can log in now.")
    await db_manager.close_database_connection()


asyncio.run(main())
