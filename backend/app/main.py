from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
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
    await db_manager.connect_to_database()

    # Optional bootstrap admin creation (disabled by default)
    if settings.ALLOW_DEFAULT_ADMIN_BOOTSTRAP:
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
    # Compresses list-heavy JSON responses (Products, Customers, Sales, ...)
    # before they go out over the wire -- meaningful on mobile data, free.
    app.add_middleware(GZipMiddleware, minimum_size=1000)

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

    return app

app = create_application()
