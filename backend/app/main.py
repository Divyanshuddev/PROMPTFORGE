"""FastAPI application entry point for PromptForge."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models  # noqa: F401
from app.api.routes import analyze, health, history, prompts, transform
from app.core.config import get_settings
from app.core.exceptions import PromptForgeError
from app.core.logging import configure_logging
from app.database.base import Base
from app.database.session import engine


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    """Construct and configure the PromptForge FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="AI Image Reverse Prompt Generator & Subject Transformation Platform",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_origin_regex=settings.frontend_origin_regex.strip() or None,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @application.exception_handler(PromptForgeError)
    async def promptforge_error_handler(_request: Request, exc: PromptForgeError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": exc.code,
                "message": exc.message,
                "details": exc.details,
            },
        )

    application.include_router(health.router, prefix="/api")
    application.include_router(analyze.router, prefix="/api")
    application.include_router(transform.router, prefix="/api")
    application.include_router(prompts.router, prefix="/api")
    application.include_router(history.router, prefix="/api")

    return application


app = create_app()
