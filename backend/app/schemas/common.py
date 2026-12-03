"""Shared Pydantic schemas for metadata and structured errors."""

from pydantic import BaseModel, Field


class ImageMetadata(BaseModel):
    """Sanitized metadata describing a validated uploaded image."""

    filename: str
    format: str
    mime_type: str
    width: int
    height: int
    file_size_bytes: int
    thumbnail_base64: str | None = Field(
        default=None,
        description="Optional small WebP data URL stored only when explicitly retained.",
    )


class ErrorDetail(BaseModel):
    """Consistent error body returned by PromptForge API endpoints."""

    code: str
    message: str
    details: dict = Field(default_factory=dict)
