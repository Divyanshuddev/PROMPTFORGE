"""Pydantic schemas for Image-to-Prompt analysis and prompt refinement."""

from enum import StrEnum

from pydantic import BaseModel, Field

from app.schemas.common import ImageMetadata


class StructuredVisualAnalysis(BaseModel):
    """Detailed visual breakdown grounded in observable facts."""

    main_subject: str = Field(default="")
    subject_appearance: str = Field(default="")
    pose_and_positioning: str = Field(default="")
    clothing_and_accessories: str = Field(default="")
    background: str = Field(default="")
    environment: str = Field(default="")
    composition: str = Field(default="")
    camera_angle: str = Field(default="")
    lighting: str = Field(default="")
    color_palette: str = Field(default="")
    shadows: str = Field(default="")
    textures: str = Field(default="")
    artistic_style: str = Field(default="")
    photography_style: str = Field(default="")
    mood: str = Field(default="")
    visual_details: str = Field(default="")
    visible_facts: list[str] = Field(
        default_factory=list,
        description="Directly observable elements present in the image.",
    )
    uncertain_elements: list[str] = Field(
        default_factory=list,
        description="Ambiguous, occluded, or low-confidence visual aspects.",
    )
    artistic_interpretation: str = Field(
        default="",
        description="Inferred stylistic intent separated from factual observation.",
    )


class AnalyzeResponse(BaseModel):
    """Response payload from POST /api/analyze."""

    history_id: str
    provider: str
    model: str
    image: ImageMetadata
    analysis: StructuredVisualAnalysis
    generated_prompt: str


class PromptAction(StrEnum):
    """Supported prompt post-processing refinements."""

    REGENERATE = "regenerate"
    IMPROVE = "improve"
    SHORTEN = "shorten"
    EXPAND = "expand"


class RefinePromptRequest(BaseModel):
    """Request payload for refining an existing prompt."""

    prompt: str = Field(..., min_length=5, max_length=8000)
    action: PromptAction
    analysis: StructuredVisualAnalysis | None = None
    instructions: str | None = Field(default=None, max_length=1000)
    model: str | None = Field(default=None, max_length=120)


class RefinePromptResponse(BaseModel):
    """Response payload for prompt refinement."""

    prompt: str
    action: PromptAction
    provider: str
    model: str
