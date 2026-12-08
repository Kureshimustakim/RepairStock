from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from app.api.v1.api import api_router
from app.core.config import settings
from app.db.session import db_manager, request_context
import logging
import uuid
from datetime import datetime, timezone

from app.services.common import BusinessError
from app.services.categories import seed_defaults as seed_categories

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


class RequestIdMiddleware:
    """Makes the app's X-Request-Id available to transaction() (see
    db/session.py), so a retried save is not saved twice."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        rid = dict(scope.get("headers") or []).get(b"x-request-id", b"").decode("latin-1").strip()[:100]
        token = request_context.set({"id": rid or None, "claimed": False})
        try:
            await self.app(scope, receive, send)
        finally:
            request_context.reset(token)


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
    await db_manager.connect_to_database()
    await bootstrap_owner()
    try:
        await seed_categories(db_manager.db)
    except Exception:  # never stop the server from starting over this
        logger.exception("Could not create the default categories")
    yield
    await db_manager.close_database_connection()


async def bootstrap_owner():
    """Create the owner from env settings when that username does not exist
    yet (first deploy). Off unless ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true."""
    if not settings.ALLOW_DEFAULT_ADMIN_BOOTSTRAP:
        return
    try:
        users = db_manager.db.users
        if await users.find_one({"username": settings.BOOTSTRAP_ADMIN_USERNAME}, {"_id": 1}):
            return
        if not settings.BOOTSTRAP_ADMIN_PASSWORD:
            logger.warning("Owner bootstrap is on but BOOTSTRAP_ADMIN_PASSWORD is empty; skipped.")
            return
        from app.core import security

        await users.insert_one({
            "id": str(uuid.uuid4()),
            "username": settings.BOOTSTRAP_ADMIN_USERNAME,
            "email": settings.BOOTSTRAP_ADMIN_EMAIL,
            "full_name": "Shop Owner",
            "role": "admin",
            "hashed_password": security.get_password_hash(settings.BOOTSTRAP_ADMIN_PASSWORD),
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.warning("Created the owner account from environment settings.")
    except Exception as e:
        logger.error(f"Failed to check/create the owner account: {e}")


def create_application() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # Middleware
    # allow_credentials=False is deliberate: the frontend authenticates via a
    # Bearer token in the Authorization header (axiosInstance has
    # withCredentials: false), never cookies -- so "credentials" in the CORS
    # sense are never actually used. With credentials off, a wildcard
    # CORS_ORIGINS="*" is the standard, safe way to serve a public API;
    # with allow_credentials=True it would instead make Starlette reflect
    # any request's Origin header back verbatim, permitting credentialed
    # cross-origin requests from any site.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).strip() for origin in settings.CORS_ORIGINS.split(",")],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestIdMiddleware)
    # Compresses list-heavy JSON responses
    # before they go out over the wire -- meaningful on mobile data, free.
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    @app.exception_handler(BusinessError)
    async def business_error_handler(request, exc: BusinessError):
        content = {"detail": exc.message}
        if exc.code:
            content["code"] = exc.code
        return JSONResponse(status_code=exc.status_code, content=content)

    # Routes
    app.include_router(api_router, prefix=settings.API_V1_STR)


    @app.get("/")
    async def root():
        return {
            "message": "RepairStock API is running",
            "status": "healthy",
            "version": settings.VERSION,
            "docs": "/docs"
        }

    @app.get("/health")
    async def health_check():
        return {
            "status": "healthy",
            "service": settings.PROJECT_NAME,
            "version": settings.VERSION
        }

    return app

app = create_application()
