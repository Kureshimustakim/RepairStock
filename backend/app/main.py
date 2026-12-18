"""RepairStock API: builds the FastAPI app (middleware, errors, routes)."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.core.middleware import RequestIdMiddleware, SecurityHeadersMiddleware
from app.db.session import db_manager
from app.services.auth import bootstrap_owner
from app.services.categories import seed_defaults as seed_categories

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_manager.connect_to_database()
    await bootstrap_owner(db_manager.db)
    try:
        await seed_categories(db_manager.db)
    except Exception:  # never stop the server from starting over this
        logger.exception("Could not create the default categories")
    yield
    await db_manager.close_database_connection()


def create_application() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        openapi_url=f"{settings.API_V1_STR}/openapi.json" if settings.SHOW_API_DOCS else None,
        docs_url="/docs" if settings.SHOW_API_DOCS else None,
        redoc_url="/redoc" if settings.SHOW_API_DOCS else None,
        lifespan=lifespan,
    )

    # allow_credentials=False on purpose: the app sends a Bearer token, never
    # cookies, so a wildcard CORS_ORIGINS="*" is safe. With credentials on,
    # Starlette would reflect any Origin and allow credentialed requests.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).strip() for origin in settings.CORS_ORIGINS.split(",")],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(GZipMiddleware, minimum_size=1000)  # smaller lists on mobile data

    register_error_handlers(app)
    app.include_router(api_router, prefix=settings.API_V1_STR)

    @app.get("/")
    async def root():
        return {"message": "RepairStock API is running", "status": "healthy", "version": settings.VERSION, "docs": "/docs"}

    @app.get("/health")
    async def health_check():
        return {"status": "healthy", "service": settings.PROJECT_NAME, "version": settings.VERSION}

    return app


app = create_application()
