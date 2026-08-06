from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api.v1.api import api_router
from app.core.config import settings
from app.db.session import db_manager
import logging
from datetime import datetime, timezone

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

DOCS_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
    "img-src 'self' data: fastapi.tiangolo.com;"
)
DEFAULT_CSP = "default-src 'self'"

SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"x-xss-protection", b"1; mode=block"),
    (b"strict-transport-security", b"max-age=31536000; includeSubDomains"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"permissions-policy", b"geolocation=(), microphone=(), camera=()"),
]


# Security Headers Middleware - plain ASGI middleware (not BaseHTTPMiddleware,
# which has a known deadlock bug under abandoned/disconnected requests)
class SecurityHeadersMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        csp = DOCS_CSP if scope["path"] in ("/docs", "/redoc") else DEFAULT_CSP

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = message.setdefault("headers", [])
                headers.extend(SECURITY_HEADERS)
                headers.append((b"content-security-policy", csp.encode()))
            await send(message)

        await self.app(scope, receive, send_with_headers)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    # TEMPORARY: don't crash the whole app if Mongo is unreachable, so
    # /debug/network stays reachable to diagnose the Render<->Atlas TLS
    # issue from inside Render's own network. Revert to letting this raise
    # once that's resolved.
    try:
        await db_manager.connect_to_database()
    except Exception:
        logger.error("Startup continuing without a database connection (temporary, for network debugging).")

    # Optional bootstrap admin creation (disabled by default)
    if settings.ALLOW_DEFAULT_ADMIN_BOOTSTRAP and db_manager.db is not None:
        try:
            admin = await db_manager.db.users.find_one(
                {"username": settings.BOOTSTRAP_ADMIN_USERNAME}, {"_id": 0}
            )
            if not admin:
                if not settings.BOOTSTRAP_ADMIN_PASSWORD:
                    logger.warning(
                        "Admin bootstrap is enabled but BOOTSTRAP_ADMIN_PASSWORD is empty; skipping admin creation."
                    )
                else:
                    from app.core import security
                    from app.models.user import UserPermissions
                    import uuid

                    hashed_pw = security.get_password_hash(
                        settings.BOOTSTRAP_ADMIN_PASSWORD
                    )
                    admin_doc = {
                        "id": str(uuid.uuid4()),
                        "username": settings.BOOTSTRAP_ADMIN_USERNAME,
                        "email": settings.BOOTSTRAP_ADMIN_EMAIL,
                        "full_name": "System Administrator",
                        "role": "admin",
                        "permissions": UserPermissions(users=True).model_dump(),
                        "hashed_password": hashed_pw,
                        "created_at": datetime.now(timezone.utc).isoformat(),
                        "failed_login_attempts": 0,
                        "lockout_until": None,
                    }
                    await db_manager.db.users.insert_one(admin_doc)
                    logger.warning(
                        "Created bootstrap admin user from environment configuration."
                    )
        except Exception as e:
            logger.error(f"Failed to check/create bootstrap admin: {e}")

    yield

    # Shutdown
    await db_manager.close_database_connection()

def create_application() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).strip() for origin in settings.CORS_ORIGINS.split(",")],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(SecurityHeadersMiddleware)

    # Routes
    app.include_router(api_router, prefix=settings.API_V1_STR)

    # Static Files
    # Ensure upload directory exists
    if not settings.UPLOAD_DIR.exists():
        settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    
    app.mount("/api/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

    @app.get("/")
    async def root():
        return {
            "message": "RealRepair API is running",
            "status": "healthy",
            "version": "2.0.0",
            "docs": "/docs"
        }

    @app.get("/health")
    async def health_check():
        return {
            "status": "healthy",
            "service": settings.PROJECT_NAME,
            "version": "2.0.0"
        }

    @app.get("/debug/network")
    async def debug_network():
        """TEMPORARY: raw socket/TLS diagnostics run from inside this
        deployment's own network, bypassing pymongo entirely, to isolate
        the Render<->Atlas TLS handshake failure. Remove once resolved."""
        import asyncio
        import socket as socket_module
        import ssl as ssl_module

        host = "ac-9ee8x5s-shard-00-00.enudrkt.mongodb.net"
        port = 27017

        def _try_handshake(label, configure_ctx):
            attempt = {"label": label}
            sock = None
            try:
                sock = socket_module.create_connection((host, port), timeout=10)
            except Exception as e:
                attempt["tcp_connect_error"] = f"{type(e).__name__}: {e}"
                return attempt
            try:
                ctx = ssl_module.create_default_context()
                configure_ctx(ctx)
                with ctx.wrap_socket(sock, server_hostname=host) as tls_sock:
                    attempt["result"] = "success"
                    attempt["tls_version"] = tls_sock.version()
                    attempt["cipher"] = tls_sock.cipher()
            except Exception as e:
                attempt["result"] = f"{type(e).__name__}: {e}"
            finally:
                try:
                    sock.close()
                except Exception:
                    pass
            return attempt

        def _run_diagnostics():
            diag = {"host": host, "port": port}
            try:
                addrs = socket_module.getaddrinfo(host, port, proto=socket_module.IPPROTO_TCP)
                diag["dns_resolution"] = [
                    {"family": str(a[0]), "sockaddr": str(a[4])} for a in addrs
                ]
            except Exception as e:
                diag["dns_resolution_error"] = f"{type(e).__name__}: {e}"
                return diag

            diag["openssl_version"] = ssl_module.OPENSSL_VERSION

            diag["attempts"] = [
                _try_handshake("default", lambda ctx: None),
                _try_handshake(
                    "tls_max_1.2",
                    lambda ctx: setattr(ctx, "maximum_version", ssl_module.TLSVersion.TLSv1_2),
                ),
                _try_handshake(
                    "tls_min_1.3",
                    lambda ctx: setattr(ctx, "minimum_version", ssl_module.TLSVersion.TLSv1_3),
                ),
            ]
            return diag

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, _run_diagnostics)

    return app

app = create_application()
