import logging
from contextlib import asynccontextmanager

import certifi
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

logger = logging.getLogger(__name__)

# (collection, keys, options). Every collection uses a UUID `id` field as its
# primary key, so each gets a unique index on it.
INDEXES = [
    ("users", "id", {"unique": True}),
    ("users", "username", {"unique": True}),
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


@asynccontextmanager
async def transaction():
    """All-or-nothing save. Yields a session to pass to every write, or None
    when the server cannot run transactions (plain local MongoDB). Callers
    validate everything before the first write, so even without a
    transaction a refused save changes nothing."""
    if not db_manager.supports_transactions:
        yield None
        return
    async with await db_manager.client.start_session() as session:
        async with session.start_transaction():
            yield session
