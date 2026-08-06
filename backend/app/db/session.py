from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
import certifi
import logging
import socket
import ssl

logger = logging.getLogger(__name__)

# Force IPv4-only DNS resolution process-wide. Some hosts have broken/
# partial IPv6 routing that produces exactly the kind of TLS handshake
# failure (SSL: TLSV1_ALERT_INTERNAL_ERROR) seen connecting to MongoDB
# Atlas from Render, even though the same connection works fine from a
# host with working IPv6. This only filters which address family DNS
# resolution returns - TLS still uses the real hostname, so certificate
# validation is unaffected.
_original_getaddrinfo = socket.getaddrinfo


def _ipv4_only_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)


socket.getaddrinfo = _ipv4_only_getaddrinfo

class Database:
    client: AsyncIOMotorClient = None
    db = None

    async def connect_to_database(self):
        # Log connection without exposing credentials
        masked_url = settings.MONGO_URL
        if "@" in masked_url:
            # Mask credentials in the URL for logging
            protocol_end = masked_url.find("://") + 3
            at_pos = masked_url.find("@")
            masked_url = masked_url[:protocol_end] + "***:***@" + masked_url[at_pos + 1:]
        logger.info(f"Connecting to MongoDB at {masked_url}...")
        # tlsCAFile pinned to certifi's bundle: some hosts' system CA store
        # fails to negotiate TLS with Atlas (SSL: TLSV1_ALERT_INTERNAL_ERROR
        # during handshake) even with a current pymongo/motor. Only pass it
        # for TLS connections (mongodb+srv://, or mongodb:// with ssl/tls=true,
        # i.e. Atlas) — passing any tls* kwarg implicitly forces TLS on, which
        # breaks a plain local mongodb://localhost connection that never
        # asked for it.
        is_tls = settings.MONGO_URL.startswith("mongodb+srv://") or any(
            flag in settings.MONGO_URL for flag in ("ssl=true", "tls=true")
        )
        client_kwargs = {}
        if is_tls:
            # Use the certifi CA bundle for Atlas TLS verification. The
            # installed PyMongo version supports tls/tlsCAFile but not
            # ssl_context in this environment.
            client_kwargs["tls"] = True
            client_kwargs["tlsCAFile"] = certifi.where()
            client_kwargs["tlsAllowInvalidCertificates"] = False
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
