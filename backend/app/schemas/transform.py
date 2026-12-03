"""Pydantic schemas for two-image Subject Transformation."""

from enum import StrEnum

from pydantic import BaseModel, Field

from app.schemas.analysis import StructuredVisualAnalysis
from app.schemas.common import ImageMetadata


class TransformationMode(StrEnum):
    """Supported transformation strategies."""

    PRESERVE_SUBJECT_TRANSFER_STYLE = "preserve_subject_transfer_style"
    RECREATE_REFERENCE = "recreate_reference"
    REPLACE_SUBJECT = "replace_subject"
    CREATIVE_TRANSFORMATION = "creative_transformation"


class StyleStrength(StrEnum):
    """Controls how strongly the reference image style influences the output prompt."""

    SUBTLE = "subtle"
    BALANCED = "balanced"
    STRONG = "strong"


class TransformationCustomizations(BaseModel):
    """Optional user overrides for the generated transformation prompt."""

    subject_description: str | None = Field(default=None, max_length=1000)
    background_changes: str | None = Field(default=None, max_length=1000)
    lighting_preferences: str | None = Field(default=None, max_length=500)
    color_preferences: str | None = Field(default=None, max_length=500)
    camera_angle: str | None = Field(default=None, max_length=300)
    aspect_ratio: str | None = Field(default=None, max_length=32)
    additional_instructions: str | None = Field(default=None, max_length=1500)


class SubjectSummary(BaseModel):
    """Extracted identity & defining attributes of the uploaded Subject Image."""

    subject_type: str = Field(default="")
    defining_features: str = Field(default="")
    appearance_details: str = Field(default="")
    clothing_or_surface: str = Field(default="")
    visible_facts: list[str] = Field(default_factory=list)
    uncertain_elements: list[str] = Field(default_factory=list)


class TransformResponse(BaseModel):
    """Response payload from POST /api/transform."""

    history_id: str
    provider: str
    model: str
    mode: TransformationMode
    style_strength: StyleStrength
    reference_image: ImageMetadata
    subject_image: ImageMetadata
    reference_analysis: StructuredVisualAnalysis
    subject_analysis: SubjectSummary
    generated_prompt: str
    identity_preservation_guidance: str
    requires_subject_image_reference: bool = True
