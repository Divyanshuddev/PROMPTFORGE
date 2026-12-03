"""FastAPI dependency providers for services and AI adapters."""

from fastapi import Depends

from app.core.config import Settings, get_settings
from app.providers.base import DirectGenerationProvider, VisionProvider
from app.providers.openai_provider import OpenAIImageGenerationAdapter, OpenAIVisionProvider
from app.services.image_service import ImageService


def get_image_service(settings: Settings = Depends(get_settings)) -> ImageService:
    """Provide configured ImageService instance."""
    return ImageService(
        max_upload_bytes=settings.max_upload_bytes,
        max_upload_mb=settings.max_upload_size_mb,
    )


def get_vision_provider(settings: Settings = Depends(get_settings)) -> VisionProvider:
    """Provide configured VisionProvider instance."""
    return OpenAIVisionProvider(settings=settings)


def get_direct_generation_provider(
    settings: Settings = Depends(get_settings),
) -> DirectGenerationProvider:
    """Provide configured DirectGenerationProvider instance."""
    return OpenAIImageGenerationAdapter(settings=settings)
