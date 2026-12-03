"""Pydantic schemas for analysis/transformation history and dashboard stats."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel


class HistoryItemResponse(BaseModel):
    """Serialized history record."""

    id: str
    analysis_type: str
    original_filename: str
    secondary_filename: str | None = None
    image_format: str
    image_width: int
    image_height: int
    file_size_bytes: int
    thumbnail_base64: str | None = None
    secondary_thumbnail_base64: str | None = None
    transformation_mode: str | None = None
    style_strength: str | None = None
    structured_analysis: dict[str, Any]
    generated_prompt: str
    user_customizations: dict[str, Any] | None = None
    provider: str
    model: str
    created_at: datetime

    model_config = {"from_attributes": True}


class HistoryListResponse(BaseModel):
    """Paginated history response."""

    items: list[HistoryItemResponse]
    total: int
    page: int
    page_size: int


class DashboardStatsResponse(BaseModel):
    """Summary counters for the main dashboard."""

    total_analyses: int
    image_to_prompt_count: int
    transformation_count: int
    saved_prompts_count: int
    openai_configured: bool
    active_vision_model: str
    max_upload_size_mb: int
