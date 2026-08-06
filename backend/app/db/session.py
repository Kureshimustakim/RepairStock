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

        mongo_url = settings.MONGO_URL
        # Force explicit TLS on SRV URIs to avoid any driver ambiguity.
        if mongo_url.startswith("mongodb+srv://") and not any(
            flag in mongo_url for flag in ("ssl=true", "tls=true", "ssl=false", "tls=false")
        ):
            mongo_url += "&tls=true" if "?" in mongo_url else "?tls=true"

        final_url = mongo_url
        if "@" in final_url:
            protocol_end = final_url.find("://") + 3
            at_pos = final_url.find("@")
            final_url = final_url[:protocol_end] + "***:***@" + final_url[at_pos + 1:]
        logger.info(f"Resolved MongoDB connection URL: {final_url}")

        # tlsCAFile pinned to certifi's bundle: some hosts' system CA store
        # fails to negotiate TLS with Atlas (SSL: TLSV1_ALERT_INTERNAL_ERROR
        # during handshake) even with a current pymongo/motor.
        is_tls = mongo_url.startswith("mongodb+srv://") or any(
            flag in mongo_url for flag in ("ssl=true", "tls=true")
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
        self.client = AsyncIOMotorClient(mongo_url, **client_kwargs)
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
