import logging
from contextlib import asynccontextmanager
from contextvars import ContextVar
from datetime import datetime, timezone

import certifi
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError, PyMongoError

from app.core.config import settings
from app.services.common import BusinessError

logger = logging.getLogger(__name__)

# (collection, keys, options). Every collection uses a UUID `id` field as its
# primary key, so each gets a unique index on it.
INDEXES = [
    ("users", "id", {"unique": True}),
    ("users", "username", {"unique": True}),
    # Saves already done, by the app's request id (kept 2 days): stops a retried save being saved twice.
    ("request_ids", "at", {"expireAfterSeconds": 2 * 24 * 3600}),
    # Wrong passwords per account + device; removed when the lock ends.
    ("login_failures", "expires_at", {"expireAfterSeconds": 0}),
    ("categories", "key", {"unique": True}),
    ("phone_models", "id", {"unique": True}),
    ("phone_models", "key", {"unique": True}),
    ("stock", "id", {"unique": True}),
    ("stock", "key", {"unique": True}),  # model + part type + mark + quality
    ("stock", [("model_key", 1), ("part_type", 1)], {}),
    ("stock", [("company_key", 1)], {}),
    ("prices", "id", {"unique": True}),
    ("prices", "key", {"unique": True}),  # model + part type + quality
    ("retailers", "id", {"unique": True}),
    ("suppliers", "id", {"unique": True}),
    ("ledger_lines", "id", {"unique": True}),
    ("ledger_lines", [("party_id", 1), ("created_at", 1)], {}),
    ("ledger_lines", [("ref_type", 1), ("ref_id", 1)], {}),
    ("payments", "id", {"unique": True}),
    ("payments", [("date", 1), ("mode", 1)], {}),
    ("payments", [("ref_type", 1), ("ref_id", 1)], {}),
    ("stock_history", "id", {"unique": True}),
    ("stock_history", [("stock_id", 1), ("created_at", 1)], {}),
    ("stock_history", [("ref_type", 1), ("ref_id", 1)], {}),
    ("repairs", "id", {"unique": True}),
    ("repairs", "token", {"unique": True}),
    ("repairs", [("status", 1), ("created_at", -1)], {}),
    ("sales", "id", {"unique": True}),
    ("sales", [("retailer_id", 1), ("created_at", -1)], {}),
    ("purchases", "id", {"unique": True}),
    ("purchases", [("supplier_id", 1), ("created_at", -1)], {}),
    ("damaged_parts", "id", {"unique": True}),
    ("damaged_parts", [("state", 1), ("created_at", -1)], {}),
]


class Database:
    client: AsyncIOMotorClient = None
    db = None
    supports_transactions: bool = False

    async def connect_to_database(self):
        masked_url = settings.MONGO_URL
        if "@" in masked_url:
            protocol_end = masked_url.find("://") + 3
            at_pos = masked_url.find("@")
            masked_url = masked_url[:protocol_end] + "***:***@" + masked_url[at_pos + 1:]
        logger.info(f"Connecting to MongoDB at {masked_url}...")

        is_tls = settings.MONGO_URL.startswith("mongodb+srv://") or any(
            flag in settings.MONGO_URL for flag in ("ssl=true", "tls=true")
        )
        client_kwargs = {}
        if is_tls:
            client_kwargs["tls"] = True
            client_kwargs["tlsCAFile"] = certifi.where()
        self.client = AsyncIOMotorClient(settings.MONGO_URL, **client_kwargs)
        self.db = self.client[settings.DB_NAME]

        await self.client.admin.command("ping")
        hello = await self.client.admin.command("hello")
        # Transactions need a replica set (Atlas always is) or a sharded cluster.
        self.supports_transactions = bool(hello.get("setName") or hello.get("msg") == "isdbgrid")
        logger.info(
            "MongoDB connected (transactions %s)",
            "on" if self.supports_transactions else "off: not a replica set",
        )
        await self._ensure_indexes()

    async def _ensure_indexes(self):
        ok = failed = 0
        for collection, keys, opts in INDEXES:
            try:
                await self.db[collection].create_index(keys, **opts)
                ok += 1
            except Exception as e:  # one bad index must not stop the app
                failed += 1
                logger.error(f"Failed to create index on {collection}.{keys}: {e}")
        logger.info(f"MongoDB indexes ensured ({ok} ok, {failed} failed)")

    async def close_database_connection(self):
        if self.client:
            self.client.close()


db_manager = Database()


# The current request: its X-Request-Id (sent by the app with every save)
# and whether a save in this request has already used it.
request_context: ContextVar[dict] = ContextVar("request_context", default=None)

ALREADY_SAVED = "This was already saved. Refresh to see it."


async def _claim_request(session):
    """Remember this request's id. A second save with the same id (the app
    retrying after a timeout) is refused instead of being saved twice."""
    ctx = request_context.get()
    if not ctx or not ctx.get("id") or ctx.get("claimed"):
        return None
    ctx["claimed"] = True
    try:
        await db_manager.db.request_ids.insert_one(
            {"_id": ctx["id"], "at": datetime.now(timezone.utc)}, session=session,
        )
    except DuplicateKeyError:
        raise BusinessError(ALREADY_SAVED, 409, code="already_saved")
    return ctx["id"]


@asynccontextmanager
async def transaction():
    """All-or-nothing save. Yields a session to pass to every write, or None
    when the server cannot run transactions (plain local MongoDB). Callers
    validate everything before the first write, so even without a
    transaction a refused save changes nothing."""
    if not db_manager.supports_transactions:
        claimed = await _claim_request(None)
        try:
            yield None
        except BaseException:
            if claimed:  # nothing was saved, so the app may try again
                await db_manager.db.request_ids.delete_one({"_id": claimed})
            raise
        return
    try:
        async with await db_manager.client.start_session() as session:
            async with session.start_transaction():
                await _claim_request(session)
                yield session
    except PyMongoError as e:
        # Two saves touched the same record at the same moment (a double tap):
        # this one was undone completely.
        if e.has_error_label("TransientTransactionError"):
            raise BusinessError("This was just changed by another save. Refresh and check.", 409)
        raise
