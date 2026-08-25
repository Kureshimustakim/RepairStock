from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
import certifi
import logging

logger = logging.getLogger(__name__)

class Database:
    client: AsyncIOMotorClient = None
    db = None

    async def connect_to_database(self):
        # Log connection without exposing credentials
        masked_url = settings.MONGO_URL
        if "@" in masked_url:
            protocol_end = masked_url.find("://") + 3
            at_pos = masked_url.find("@")
            masked_url = masked_url[:protocol_end] + "***:***@" + masked_url[at_pos + 1:]
        logger.info(f"Connecting to MongoDB at {masked_url}...")

        # tlsCAFile pinned to certifi's bundle rather than relying on the
        # host's system CA store, which has been unreliable across some
        # hosting providers.
        is_tls = settings.MONGO_URL.startswith("mongodb+srv://") or any(
            flag in settings.MONGO_URL for flag in ("ssl=true", "tls=true")
        )
        client_kwargs = {}
        if is_tls:
            client_kwargs["tls"] = True
            client_kwargs["tlsCAFile"] = certifi.where()
            client_kwargs["tlsAllowInvalidCertificates"] = False
            client_kwargs["tlsAllowInvalidHostnames"] = False
        self.client = AsyncIOMotorClient(settings.MONGO_URL, **client_kwargs)
        self.db = self.client[settings.DB_NAME]

        # Verify connection
        try:
            await self.client.admin.command('ping')
            logger.info("✅ MongoDB connected successfully")
        except Exception as e:
            logger.error(f"❌ MongoDB connection failed: {e}")
            raise e

        await self._ensure_indexes()

    async def _ensure_indexes(self):
        """Every collection uses a custom UUID `id` field as its real primary
        key (looked up via find_one({"id": ...}) everywhere) instead of
        Mongo's own `_id` -- so without an explicit index here, every single
        lookup by id, across every collection, was a full collection scan.
        create_index is idempotent (safe to run on every startup). Each
        index is attempted independently -- e.g. a pre-existing duplicate
        that would violate a unique constraint only skips that one index,
        not the rest, and never blocks the app from starting."""
        specs = {
            "users": [("id", {"unique": True}), ("username", {"unique": True})],
            "customers": [("id", {"unique": True}), ("phone", {})],
            "suppliers": [("id", {"unique": True}), ("phone", {})],
            "products": [("id", {"unique": True}), ("sku", {}), ("category", {})],
            "sales": [("id", {"unique": True}), ("customer_id", {}), ("created_at", {})],
            "purchases": [("id", {"unique": True}), ("supplier_id", {}), ("created_at", {})],
            "payments": [("id", {"unique": True}), ("entity_id", {}), ("created_at", {})],
            "repair_jobs": [
                ("id", {"unique": True}), ("job_id", {"unique": True}),
                ("customer_id", {}), ("status", {}), ("created_at", {}),
            ],
            "orders": [("id", {"unique": True}), ("order_id", {"unique": True}), ("retailer_id", {})],
            "retailer_payments": [("id", {"unique": True}), ("retailer_id", {})],
            "product_price_history": [("product_id", {})],
            "inventory_audit": [("product_id", {})],
            "audit_log": [("created_at", {})],
        }
        ok, failed = 0, 0
        for collection, fields in specs.items():
            for field, opts in fields:
                try:
                    await self.db[collection].create_index(field, **opts)
                    ok += 1
                except Exception as e:
                    failed += 1
                    logger.error(f"Failed to create index on {collection}.{field}: {e}")
        logger.info(f"✅ MongoDB indexes ensured ({ok} ok, {failed} failed)")

    async def close_database_connection(self):
        if self.client:
            self.client.close()
            logger.info("MongoDB connection closed")

db_manager = Database()

async def get_database():
    return db_manager.db
