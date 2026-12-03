"""Health and configuration status endpoints."""

from dataclasses import asdict

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import get_vision_provider
from app.core.config import OPENROUTER_VISION_MODELS, Settings, get_settings
from app.database.session import get_db
from app.providers.base import VisionProvider

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(
    settings: Settings = Depends(get_settings),
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> dict:
    """Return backend health, database status, and non-sensitive AI configuration flags."""
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    provider_mode = (
        "openrouter"
        if settings.using_openrouter
        else ("openai" if settings.is_openai_configured else "unconfigured")
    )

    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "version": settings.app_version,
        "ai_configured": vision_provider.is_configured(),
        "active_provider": vision_provider.provider_name,
        "provider_mode": provider_mode,
        "vision_model": settings.resolved_vision_model,
        "text_model": settings.resolved_text_model,
        "image_model": settings.openai_image_model,
        "fallback_models": settings.fallback_model_list,
        "enable_model_fallback": settings.enable_model_fallback,
        "available_models": [asdict(m) for m in OPENROUTER_VISION_MODELS],
        "direct_image_generation_configured": settings.has_direct_openai_key,
        "max_upload_size_mb": settings.max_upload_size_mb,
        "rate_limit_rpm": settings.rate_limit_requests_per_minute,
    }
