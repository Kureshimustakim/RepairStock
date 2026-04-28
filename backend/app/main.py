from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response
from starlette.requests import Request
from starlette.types import ASGIApp
from fastapi.staticfiles import StaticFiles
from app.api.v1.api import api_router
from app.core.config import settings
from app.db.session import db_manager, Database
import logging
from datetime import datetime, timezone

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Security Headers Middleware
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        # Relax CSP for Swagger UI docs pages (they load assets from cdn.jsdelivr.net)
        if request.url.path in ("/docs", "/redoc"):
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; "
                "script-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
                "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
                "img-src 'self' data: fastapi.tiangolo.com;"
            )
        else:
            response.headers["Content-Security-Policy"] = "default-src 'self'"
        return response

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await db_manager.connect_to_database()
    
    # Ensure default admin exists
    try:
        admin = await db_manager.db.users.find_one({"username": "admin"}, {"_id": 0})
        if not admin:
            # Create default admin
            from app.core import security
            from app.models.user import UserPermissions
            import uuid
            
            hashed_pw = security.get_password_hash("admin123")
            admin_doc = {
                "id": str(uuid.uuid4()),
                "username": "admin",
                "email": "admin@repairstock.com",
                "full_name": "System Administrator",
                "role": "admin",
                "permissions": UserPermissions(users=True).model_dump(),
                "hashed_password": hashed_pw,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "failed_login_attempts": 0,
                "lockout_until": None,
            }
            await db_manager.db.users.insert_one(admin_doc)
            logger.info("Created default admin user")
    except Exception as e:
        logger.error(f"Failed to check/create admin: {e}")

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

    return app

app = create_application()
