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
            if settings.MONGO_TLS_INSECURE:
                client_kwargs["tlsInsecure"] = True
                logger.warning(
                    "MONGO_TLS_INSECURE=true: MongoDB TLS certificate validation is disabled. "
                    "Use only for debugging and temporary troubleshooting."
                )
            else:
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

    async def close_database_connection(self):
        if self.client:
            self.client.close()
            logger.info("MongoDB connection closed")

db_manager = Database()

async def get_database():
    return db_manager.db
