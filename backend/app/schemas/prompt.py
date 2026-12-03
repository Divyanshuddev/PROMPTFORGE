"""Pydantic schemas for Prompt Library and Universal Prompt Optimizer."""

from datetime import datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field


class TargetPlatform(StrEnum):
    """Supported target image-generation platforms."""

    UNIVERSAL = "universal"
    OPENAI = "openai"
    MIDJOURNEY = "midjourney"
    STABLE_DIFFUSION = "stable_diffusion"
    FLUX = "flux"
    OTHER = "other"


class PlatformInfo(BaseModel):
    """Capabilities and usage notes for a target image-generation platform."""

    id: TargetPlatform
    name: str
    supports_direct_api_generation: bool
    supports_reference_image: bool
    supports_negative_prompt: bool
    instructions: str
    reference_image_guidance: str


class OptimizePromptRequest(BaseModel):
    """Request payload for POST /api/prompts/optimize."""

    prompt: str = Field(..., min_length=5, max_length=8000)
    target_platform: TargetPlatform
    aspect_ratio: str | None = Field(default=None, max_length=32)
    include_subject_reference_note: bool = False
    additional_guidance: str | None = Field(default=None, max_length=1000)
    model: str | None = Field(default=None, max_length=120)


class OptimizePromptResponse(BaseModel):
    """Response payload from POST /api/prompts/optimize."""

    target_platform: TargetPlatform
    platform_name: str
    optimized_prompt: str
    negative_prompt: str | None = None
    platform_instructions: str
    reference_image_guidance: str
    used_ai_optimization: bool
    provider: str | None = None
    model: str | None = None


class PromptCreate(BaseModel):
    """Payload to save a new prompt in the library."""

    title: str = Field(..., min_length=1, max_length=200)
    prompt_text: str = Field(..., min_length=1, max_length=12000)
    negative_prompt: str | None = Field(default=None, max_length=4000)
    category: str = Field(default="General", min_length=1, max_length=80)
    tags: list[str] = Field(default_factory=list, max_length=20)
    target_platform: TargetPlatform = TargetPlatform.UNIVERSAL
    analysis_data: dict[str, Any] | None = None
    image_metadata: dict[str, Any] | None = None
    history_id: str | None = None


class PromptUpdate(BaseModel):
    """Payload to update an existing saved prompt."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    prompt_text: str | None = Field(default=None, min_length=1, max_length=12000)
    negative_prompt: str | None = Field(default=None, max_length=4000)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    tags: list[str] | None = Field(default=None, max_length=20)
    target_platform: TargetPlatform | None = None


class PromptResponse(BaseModel):
    """Serialized saved prompt."""

    id: str
    title: str
    prompt_text: str
    negative_prompt: str | None = None
    category: str
    tags: list[str]
    target_platform: TargetPlatform
    analysis_data: dict[str, Any] | None = None
    image_metadata: dict[str, Any] | None = None
    history_id: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PromptListResponse(BaseModel):
    """Paginated prompt library listing."""

    items: list[PromptResponse]
    total: int
    page: int
    page_size: int
    categories: list[str]
